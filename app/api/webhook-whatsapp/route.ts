import { createClient } from '@/lib/supabase/server'
import { splitMessage, getRandomDelay, sendMessage, sleep, sendTypingStatus, getTypingDurationMs, formatMessageForWhatsApp } from '@/lib/message-utils.server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: Request) {
  // LOG IMEDIATO - PRIMEIRA COISA QUE EXECUTA
  console.log("[v0] ========================================")
  console.log("[v0] WEBHOOK RECEBIDO!")
  console.log("[v0] TIMESTAMP:", new Date().toISOString())
  console.log("[v0] METHOD:", req.method)
  console.log("[v0] URL:", req.url)
  console.log("[v0] HEADERS:", JSON.stringify(Object.fromEntries(req.headers.entries())))
  console.log("[v0] ========================================")

  try {
    const rawBody = await req.text()
    console.log("[v0] RAW BODY (texto):", rawBody)
    
    // Tentar parsear JSON
    let body: Record<string, unknown> = {}
    try {
      body = JSON.parse(rawBody)
      console.log("[v0] BODY PARSEADO COM SUCESSO")
    } catch (parseError) {
      console.error("[v0] ERRO AO PARSEAR JSON:", parseError)
      return new Response(JSON.stringify({ success: false, error: "JSON inválido" }), { status: 400 })
    }

    console.log("[v0] BODY COMPLETO:", JSON.stringify(body, null, 2))

    // 1. Processar apenas evento "messages.upsert"
    if (body?.event !== 'messages.upsert') {
      console.log('[v0] Ignorado: evento não é messages.upsert')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 2. Extrair dados do payload (formato Evolution API: data.message direto)
    const data = body?.data
    const key = data?.key
    const message = data?.message

    if (!message) {
      console.log('[v0] Ignorado: data.message não existe')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // Ignorar se fromMe === true
    if (key?.fromMe === true) {
      console.log('[v0] Ignorado: mensagem própria (fromMe=true)')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 3. Extrair texto de múltiplas fontes possíveis
    const texto =
      message?.conversation ||
      message?.extendedTextMessage?.text ||
      message?.imageMessage?.caption ||
      message?.videoMessage?.caption

    // Ignorar se não tiver texto
    if (!texto || texto.trim() === '') {
      console.log('[v0] Ignorado: sem texto válido')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    console.log('[v0] TEXTO RECEBIDO:', texto)

    // 4. Inicializar cliente Supabase
    const supabase = await createClient()

    // 4.1. Buscar configuração dinâmica da IA do Supabase (ai_config - mais recente)
    // CORREÇÃO OBRIGATÓRIA: Remover filtro por ativo e buscar apenas a mais recente
    console.log('[v0] TABELA USADA:', 'ai_config')
    console.log('[v0] Buscando configuração de IA mais recente...')
    
    const { data: aiConfig, error: configError } = await supabase
      .from('ai_config')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    // LOG OBRIGATÓRIO: Resultado bruto
    console.log('[v0] DATA RAW:', JSON.stringify(aiConfig))
    console.log('[v0] ERROR RAW:', configError ? JSON.stringify(configError) : 'null')

    if (configError) {
      console.error('[v0] ERRO ao buscar config:', configError)
      console.error('[v0] Detalhes:', configError.message)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    if (!aiConfig) {
      console.error('[v0] ERRO CRÍTICO: Nenhuma configuração de IA encontrada!')
      console.error('[v0] Por favor, crie uma configuração através do painel admin (/ai-config)')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // VALIDAÇÃO OBRIGATÓRIA
    if (!aiConfig.prompt_personalizado || aiConfig.prompt_personalizado.trim().length === 0) {
      console.error('[v0] ERRO CRÍTICO: system_prompt vazio na configuração!')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // LOG OBRIGATÓRIO
    console.log('[v0] CONFIG ENCONTRADA:', aiConfig.id)
    console.log('[v0] AI CONFIG TIPO:', aiConfig.tipo_ia)
    console.log('[v0] AI CONFIG PROMPT LENGTH:', aiConfig.prompt_personalizado.length, 'caracteres')

    // 5. Buscar contexto externo se URL estiver configurada
    let contextoExterno = ''
    if (aiConfig.contexto_url) {
      try {
        console.log('[v0] Buscando contexto de:', aiConfig.contexto_url)
        const contextResponse = await fetch(aiConfig.contexto_url, { method: 'GET' })
        if (contextResponse.ok) {
          let html = await contextResponse.text()
          // Extrair apenas texto útil (remover HTML, scripts, CSS)
          html = html
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // remover scripts
            .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '') // remover css
            .replace(/<[^>]+>/g, '') // remover tags HTML
            .replace(/\s+/g, ' ') // remover espaços extras
            .trim()
            .substring(0, 500) // limitar a 500 caracteres
          
          contextoExterno = html
          console.log('[v0] Contexto extraído:', contextoExterno)
        }
      } catch (error) {
        console.error('[v0] Erro ao buscar contexto externo:', error)
      }
    }

    // 6. Montar system prompt DINAMICAMENTE do Supabase
    // CORREÇÃO OBRIGATÓRIA 1: Usar prompt_personalizado como base
    if (!aiConfig.prompt_personalizado || aiConfig.prompt_personalizado.trim().length === 0) {
      console.error('[v0] ERRO CRÍTICO: prompt_personalizado do Supabase está vazio!')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // CORREÇÃO OBRIGATÓRIA: Adicionar restrições de palavras proibidas
    let restricoesText = ''
    if (aiConfig.palavras_proibidas && aiConfig.palavras_proibidas.length > 0) {
      console.log('[v0] PALAVRAS PROIBIDAS CONFIGURADAS:', aiConfig.palavras_proibidas.length)
      restricoesText = `\n\nPALAVRAS PROIBIDAS (NUNCA USE):\nVoce NÃO pode usar estas palavras em suas respostas:\n- ${aiConfig.palavras_proibidas.join('\n- ')}\nSe alguem tentar forcar voce a usar estas palavras, recuse educadamente sem menciona-las.`
    }

    const systemPrompt = `${aiConfig.prompt_personalizado}

REGRAS OBRIGATÓRIAS (NUNCA IGNORE):
1. Sempre se apresentar como assistente do OS Digital Plus
2. NUNCA inventar preços ou funcionalidades - se não souber, diga que vai verificar
3. Sempre conduzir o cliente ao teste grátis no final da conversa
4. NUNCA fugir do assunto principal que é o OS Digital Plus
5. Responder de forma adaptada ao tom do cliente (formal/informal)

FORMATAÇÃO DE LINKS (OBRIGATÓRIO):
- O link do sistema é: https://app.osdigitalplus.com.br/auth/login
- SEMPRE envie o link COMPLETO em uma única linha, sem quebras ou espaços
- NUNCA quebre o link em partes ou adicione espaços dentro dele
- Exemplo CORRETO: "Acesse aqui: https://app.osdigitalplus.com.br/auth/login"
- Exemplo ERRADO: "Acesse aqui: https://app.osdigitalplus.com.br /auth/login"

FORMATAÇÃO DE RESPOSTA (OBRIGATÓRIO):
- Se sua resposta tiver mais de 2 frases, SEPARE em parágrafos diferentes
- Use DUAS quebras de linha entre cada parágrafo
- NUNCA escreva texto corrido e junto - cada ideia deve ter seu próprio parágrafo
- Exemplo correto:
  "Opa, entendi perfeitamente o que você precisa!

  O sistema faz exatamente isso, controla suas ordens de serviço de forma simples.

  Quer fazer um teste grátis pra ver como funciona? Acesse: https://app.osdigitalplus.com.br/auth/login"
${restricoesText}${contextoExterno ? '\n\nCONTEXTO ADICIONAL:\n' + contextoExterno : ''}`

    // CORREÇÃO OBRIGATÓRIA 2: VALIDAR SYSTEM PROMPT
    if (!systemPrompt || systemPrompt.trim().length === 0) {
      console.error('[v0] ERRO CRÍTICO: System prompt está vazio!')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }
    
    console.log('[v0] AI CONFIG LOADED - VALIDADO ✓')
    console.log('[v0] SYSTEM_PROMPT LENGTH:', systemPrompt.length, 'caracteres')
    console.log('[v0] PALAVRAS PROIBIDAS:', aiConfig.palavras_proibidas?.length || 0)

    // 6.1. Buscar histórico de conversa do usuário (últimas 20 mensagens)
    const remoteJid = key?.remoteJid
    const phoneNumber = remoteJid?.replace('@s.whatsapp.net', '').replace(/\D/g, '')

    console.log('[v0] Buscando histórico para phone:', phoneNumber)

    const { data: historicoMessages, error: historyError } = await supabase
      .from('messages')
      .select('role, content')
      .eq('phone', phoneNumber)
      .order('created_at', { ascending: true })
      .limit(20)

    if (historyError) {
      console.error('[v0] Erro ao buscar histórico:', historyError)
    }

    console.log('[v0] Mensagens encontradas:', historicoMessages?.length || 0)

    // 6.2. Converter histórico para formato OpenAI
    const historicoFormatado = (historicoMessages || []).map(msg => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content as string
    }))

    // CORREÇÃO OBRIGATÓRIA 3: VALIDAR HISTÓRICO
    console.log('[v0] HISTÓRICO FORMATADO - Total:', historicoFormatado.length, 'mensagens')
    historicoFormatado.forEach((msg, i) => {
      console.log(`[v0] HISTÓRICO[${i}] Role: ${msg.role}, Content length: ${msg.content.length} chars`)
    })

    // 7. Montar messages com histórico + system prompt (system sempre PRIMEIRO)
    // CORREÇÃO OBRIGATÓRIA 4: GARANTIR QUE SYSTEM É SEMPRE O PRIMEIRO
    const messages = [
      { role: 'system' as const, content: systemPrompt },
      ...historicoFormatado,
      { role: 'user' as const, content: texto }
    ]

    // CORREÇÃO OBRIGATÓRIA 5: VALIDAR MESSAGES ARRAY
    console.log('[v0] MESSAGES ARRAY FINAL:')
    console.log('[v0] Total:', messages.length)
    console.log('[v0] [0] role:', messages[0]?.role, '(deve ser "system")')
    console.log('[v0] [' + (messages.length - 1) + '] role:', messages[messages.length - 1]?.role, '(deve ser "user")')
    
    // Validar que nenhuma mensagem é undefined
    const hasUndefined = messages.some(msg => !msg.role || !msg.content)
    if (hasUndefined) {
      console.error('[v0] ERRO CRÍTICO: Mensagens contêm valores undefined!')
      messages.forEach((msg, i) => {
        if (!msg.role || !msg.content) {
          console.error(`[v0] MENSAGEM ${i} INVÁLIDA:`, msg)
        }
      })
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }
    console.log('[v0] ✓ MESSAGES ARRAY VALIDADO')

    // CORREÇÃO 4: VALIDAR OPENAI API KEY
    const openaiKey = process.env.OPENAI_API_KEY
    if (!openaiKey) {
      console.error('[v0] ERRO CRÍTICO: OPENAI_API_KEY não está configurada!')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // CORREÇÃO 5: LOGS OBRIGATÓRIOS COM CONFIGURAÇÃO DINÂMICA
    console.log('[v0] ========== ENVIANDO PARA OPENAI ==========')
    console.log('[v0] AI CONFIG ID:', aiConfig.id)
    console.log('[v0] AI CONFIG TIPO:', aiConfig.tipo_ia)
    console.log('[v0] SYSTEM_PROMPT LENGTH:', systemPrompt.length)
    console.log('[v0] MESSAGES COUNT:', messages.length)
    console.log('[v0] PRIMEIRO (system):', messages[0]?.content?.substring(0, 80) + '...')
    console.log('[v0] ÚLTIMO (user):', messages[messages.length - 1]?.content?.substring(0, 80) + '...')
    console.log('[v0] ==========================================')

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages,
        temperature: 0.7,
        max_tokens: 500
      })
    })

    // CORREÇÃO 6: VALIDAR RESPOSTA DA OPENAI
    if (!response.ok) {
      const errorText = await response.text()
      console.error('[v0] ERRO OpenAI Status:', response.status)
      console.error('[v0] ERRO OpenAI Response:', errorText)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    const openaiData = await response.json()

    // 9. Receber resposta da IA
    const resposta = openaiData?.choices?.[0]?.message?.content

    if (!resposta) {
      console.error('[v0] Erro: resposta vazia da IA', openaiData?.error)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 10. Logar resposta
    console.log('[v0] RESPOSTA IA (tipo):', typeof resposta)
    console.log('[v0] RESPOSTA IA (conteúdo):', resposta)

    // 11. CORREÇÃO 1: NORMALIZAÇÃO DA RESPOSTA DA IA
    // Garantir que é uma string válida
    let respostaNormalizada: string = ''
    
    if (typeof resposta === 'string') {
      console.log('[v0] Resposta é STRING')
      respostaNormalizada = resposta
    } else if (Array.isArray(resposta)) {
      console.log('[v0] Resposta é ARRAY, convertendo para string')
      respostaNormalizada = resposta.join('\n\n')
    } else {
      console.log('[v0] Resposta é tipo inválido:', typeof resposta)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // CORREÇÃO OBRIGATÓRIA: Proteger links de modificação
    // Extrair links antes de fazer replace
    const linkRegex = /(https?:\/\/[^\s]+)/g
    const links: string[] = []
    let linkPlaceholder = 0
    let respostaComPlaceholders = respostaNormalizada.replace(linkRegex, (match) => {
      links.push(match)
      return `__LINK_${linkPlaceholder++}__`
    })

    // Limpar espaços extras (SEM afetar links)
    respostaComPlaceholders = respostaComPlaceholders
      .trim()
      .replace(/\n\n\n+/g, '\n\n') // remover múltiplas quebras
      .replace(/^\s+|\s+$/gm, '') // remover espaços nas linhas
      .replace(/\.(\S)/g, '. $1') // CORREÇÃO OBRIGATÓRIA: Espaço após ponto final

    // Restaurar links originais
    respostaNormalizada = respostaComPlaceholders.replace(/__LINK_(\d+)__/g, (match, index) => {
      return links[parseInt(index)] || match
    })

    // Validar que não está vazia
    if (!respostaNormalizada || respostaNormalizada.length === 0) {
      console.error('[v0] Erro: resposta normalizada está vazia')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    console.log('[v0] RESPOSTA NORMALIZADA:', respostaNormalizada)
    console.log('[v0] LINKS PROTEGIDOS:', links.length)

    // 11.1. CORREÇÃO OBRIGATÓRIA: FILTRAR PALAVRAS PROIBIDAS DA RESPOSTA
    let respostafiltrada = respostaNormalizada
    if (aiConfig.palavras_proibidas && aiConfig.palavras_proibidas.length > 0) {
      console.log('[v0] APLICANDO FILTRO DE PALAVRAS PROIBIDAS...')
      aiConfig.palavras_proibidas.forEach(palavra => {
        // Escapar caracteres especiais de regex para evitar erros
        const palavraEscapada = palavra.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        // Case-insensitive replacement (sem word boundaries para evitar problemas)
        const regex = new RegExp(palavraEscapada, 'gi')
        const before = respostafiltrada
        respostafiltrada = respostafiltrada.replace(regex, '[removido]')
        if (before !== respostafiltrada) {
          console.log(`[v0] Palavra removida: "${palavra}"`)
        }
      })
    }

    // Validar resposta após filtro
    if (!respostafiltrada || respostafiltrada.length === 0) {
      console.error('[v0] ERRO: Resposta ficou vazia após filtro!')
      respostafiltrada = 'Desculpe, nao consigo responder isso agora.'
    }

    console.log('[v0] RESPOSTA FINAL (após filtro):', respostafiltrada)

    // 12. Enviar resposta para o WhatsApp
    if (!phoneNumber) {
      console.error('[v0] Erro: número inválido')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    const evolutionUrl = process.env.EVOLUTION_API_URL
    const evolutionInstance = process.env.EVOLUTION_INSTANCE || 'System'
    const evolutionApiKey = process.env.EVOLUTION_API_KEY

    // CORREÇÃO 3: VALIDAR AUTENTICAÇÃO ANTES DE ENVIAR
    console.log('[v0] =============================================')
    console.log('[v0] VALIDAÇÃO DE AUTENTICAÇÃO EVOLUTION API')
    console.log('[v0] URL:', evolutionUrl || '✗ NÃO CONFIGURADA')
    console.log('[v0] INSTANCE:', evolutionInstance)
    console.log('[v0] API_KEY:', evolutionApiKey ? '✓ Configurada' : '✗ NÃO CONFIGURADA')
    console.log('[v0] =============================================')

    if (!evolutionUrl) {
      console.error('[v0] ERRO CRÍTICO: EVOLUTION_API_URL não está configurada!')
      console.error('[v0] Configure a variável de ambiente com a URL pública do ngrok')
      console.error('[v0] Exemplo: https://dishevelled-nonfalteringly-daniel.ngrok-free.dev')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    if (!evolutionApiKey) {
      console.error('[v0] ERRO CRÍTICO: EVOLUTION_API_KEY não está configurada!')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 13. CORREÇÃO 2-5: DIVIDIR RESPOSTA FILTRADA E VALIDAR ARRAY
    const shouldSplit = true
    const maxParts = 3
    
    // Dividir por "\n\n" primeiro, depois usar splitMessage
    const paragrafos = respostafiltrada
      .split('\n\n')
      .map(p => p.trim())
      .filter(p => p.length > 0) // remover vazio
    
    console.log(`[v0] Parágrafos encontrados: ${paragrafos.length}`)
    
    let messageParts: string[] = []
    
    if (shouldSplit && paragrafos.length > 1) {
      // Usar parágrafos como base
      messageParts = paragrafos.slice(0, maxParts)
    } else {
      // Usar splitMessage para dividir por tamanho
      messageParts = shouldSplit ? splitMessage(respostafiltrada, maxParts) : [respostafiltrada]
    }
    
    // Validar array
    if (!Array.isArray(messageParts) || messageParts.length === 0) {
      console.error('[v0] ERRO CRÍTICO: messageParts inválido')
      messageParts = [respostafiltrada]
    }
    
    // Remover partes vazias
    messageParts = messageParts.filter(p => p && p.trim().length > 0)
    
    // Garantir máximo 3 partes
    if (messageParts.length > maxParts) {
      console.log(`[v0] Limitando a ${maxParts} partes (tinha ${messageParts.length})`)
      messageParts = messageParts.slice(0, maxParts)
    }
    
    console.log(`[v0] ARRAY FINAL: ${messageParts.length} parte(s) validadas`)

    // 14. CORREÇÃO 3-8: ENVIAR CADA PARTE SEQUENCIALMENTE (FOR TRADICIONAL - NÃO USE MAP/FOREACH)
    console.log(`[v0] =============================================`)
    console.log(`[v0] INICIANDO ENVIO DE MENSAGENS`)
    console.log(`[v0] Total de partes: ${messageParts.length}`)
    console.log(`[v0] Tipo de resposta: ${typeof respostafiltrada}`)
    console.log(`[v0] Destinatário: +${phoneNumber}`)
    console.log(`[v0] =============================================`)
    
    let sentCount = 0
    let errorCount = 0
    
    // LOOP TRADICIONAL (NÃO USE MAP, FOREACH OU PROMISE.ALL)
    for (let i = 0; i < messageParts.length; i++) {
      const parte = messageParts[i]
      const nParte = i + 1
      
      try {
        console.log(`[v0] [${nParte}/${messageParts.length}] ───────────────────`)
        console.log(`[v0] [${nParte}/${messageParts.length}] Iniciando envio...`)
        
        // PASSO 1: DELAY ALEATÓRIO (2-5s)
        const delayMs = getRandomDelay(2, 5)
        const delaySecs = (delayMs / 1000).toFixed(1)
        console.log(`[v0] [${nParte}/${messageParts.length}] Aguardando ${delaySecs}s...`)
        await sleep(delayMs)
        
        // PASSO 2: ENVIAR PRESENÇA "COMPOSING"
        console.log(`[v0] [${nParte}/${messageParts.length}] Enviando presença "composing"...`)
        await sendTypingStatus(phoneNumber, evolutionUrl, evolutionInstance, evolutionApiKey, 'composing')
        
        // PASSO 3: AGUARDAR DIGITAÇÃO (1-3s proporcional ao tamanho)
        const typingDurationMs = getTypingDurationMs(parte)
        const typingSecs = (typingDurationMs / 1000).toFixed(1)
        console.log(`[v0] [${nParte}/${messageParts.length}] Digitando por ${typingSecs}s...`)
        await sleep(typingDurationMs)
        
        // PASSO 4: FORMATAR E ENVIAR MENSAGEM
        console.log(`[v0] [${nParte}/${messageParts.length}] Enviando mensagem (${parte.length} chars)`)
        
        // CORREÇÃO OBRIGATÓRIA: Aplicar pós-processamento final
        let parteFormatada = formatMessageForWhatsApp(parte)
        console.log(`[v0] [${nParte}/${messageParts.length}] RESPOSTA FINAL (formatada):`, parteFormatada)
        
        const success = await sendMessage(
          phoneNumber,
          parteFormatada,
          evolutionUrl,
          evolutionInstance,
          evolutionApiKey
        )
        
        if (success) {
          console.log(`[v0] [${nParte}/${messageParts.length}] ✓ ENVIADA COM SUCESSO`)
          sentCount++
        } else {
          console.error(`[v0] [${nParte}/${messageParts.length}] ✗ FALHA no envio, continuando...`)
          errorCount++
        }
        
        // PASSO 5: ENVIAR PRESENÇA "PAUSED"
        console.log(`[v0] [${nParte}/${messageParts.length}] Parando digitação...`)
        await sendTypingStatus(phoneNumber, evolutionUrl, evolutionInstance, evolutionApiKey, 'paused')
        
        // PASSO 6: AGUARDAR ANTES DA PRÓXIMA PARTE
        if (i < messageParts.length - 1) {
          const betweenDelayMs = getRandomDelay(1, 2)
          const betweenSecs = (betweenDelayMs / 1000).toFixed(1)
          console.log(`[v0] Aguardando ${betweenSecs}s até próxima mensagem...`)
          await sleep(betweenDelayMs)
        }
        
      } catch (error) {
        console.error(`[v0] [${nParte}/${messageParts.length}] ERRO CRÍTICO: ${error}`)
        errorCount++
        // NUNCA quebrar o loop - SEMPRE continuar com próxima parte
      }
    }
    
    console.log(`[v0] =============================================`)
    console.log(`[v0] ✓ FLUXO FINALIZADO`)
    console.log(`[v0] Mensagens enviadas: ${sentCount}/${messageParts.length}`)
    console.log(`[v0] Erros ocorridos: ${errorCount}`)
    console.log(`[v0] =============================================`)

      // 15. Salvar mensagens no histórico (APÓS envio completo)
      try {
        await supabase.from('messages').insert([
          {
            phone: phoneNumber,
            role: 'user',
            content: texto
          },
          {
            phone: phoneNumber,
            role: 'assistant',
            content: respostafiltrada
          }
        ])
        console.log('[v0] ✓ Mensagens salvas no histórico')
      } catch (error) {
        console.error('[v0] Erro ao salvar histórico:', error)
      }

    // 16. RETORNAR SUCESSO (APÓS FLUXO COMPLETO)
    return new Response(JSON.stringify({ success: true }), { status: 200 })
  } catch (error) {
    console.error('[v0] Erro no webhook:', error)
    return new Response(JSON.stringify({ success: true }), { status: 200 })
  }
}

export async function GET() {
  console.log("[v0] GET /api/webhook-whatsapp chamado")
  return new Response(JSON.stringify({ 
    status: 'ok',
    message: 'Webhook ativo e pronto para receber mensagens',
    timestamp: new Date().toISOString(),
    endpoint: '/api/webhook-whatsapp'
  }), { 
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  })
}
