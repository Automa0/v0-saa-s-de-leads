import { createClient } from '@/lib/supabase/server'
import { splitMessage, getRandomDelay, sendMessage, sleep, sendTypingStatus, getTypingDurationMs } from '@/lib/message-utils.server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: Request) {
  try {
    const body = await req.json()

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

    // 4. Buscar configuração no banco
    const supabase = await createClient()
    const { data: config, error: configError } = await supabase
      .from('config')
      .select('ai_instruction, ai_rules, ai_context_url, delay_min, delay_max, split_messages, max_message_parts')
      .limit(1)
      .single()

    if (configError || !config) {
      console.error('[v0] Erro ao buscar config:', configError)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 5. Buscar contexto externo se URL estiver configurada
    let contextoExterno = ''
    if (config.ai_context_url) {
      try {
        console.log('[v0] Buscando contexto de:', config.ai_context_url)
        const contextResponse = await fetch(config.ai_context_url, { method: 'GET' })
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

    // 6. Montar system prompt
    const systemPrompt = `${config.ai_instruction}

REGRAS IMPORTANTES:
${config.ai_rules}${contextoExterno ? '\n\nCONTEXTO ADICIONAL:\n' + contextoExterno : ''}`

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
      role: msg.role,
      content: msg.content
    }))

    console.log('[v0] HISTÓRICO:', historicoFormatado)

    // 7. Montar messages com histórico
    const messages = [
      { role: 'system', content: systemPrompt },
      ...historicoFormatado,
      { role: 'user', content: texto }
    ]

    // 8. LOG OBRIGATÓRIO
    console.log('[v0] SYSTEM PROMPT:', systemPrompt)
    console.log('[IA] HISTÓRICO ENVIADO:', JSON.stringify(messages, null, 2))
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages,
        temperature: 0.7,
        max_tokens: 500
      })
    })

    const openaiData = await response.json()

    // 9. Receber resposta da IA
    const resposta = openaiData?.choices?.[0]?.message?.content

    if (!resposta) {
      console.error('[v0] Erro: resposta vazia da IA', openaiData?.error)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 10. Logar resposta
    console.log('[v0] RESPOSTA IA:', resposta)

    // 11. Enviar resposta para o WhatsApp
    if (!phoneNumber) {
      console.error('[v0] Erro: número inválido')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    const evolutionUrl = process.env.EVOLUTION_API_URL || 'http://localhost:8083'
    const evolutionInstance = process.env.EVOLUTION_INSTANCE || 'System'
    const evolutionApiKey = process.env.EVOLUTION_API_KEY

    // 11.1. Dividir mensagem se configurado
    const shouldSplit = config.split_messages ?? true
    const maxParts = config.max_message_parts || 3
    const messageParts = shouldSplit ? splitMessage(resposta, maxParts) : [resposta]

    console.log(`[v0] Dividiu resposta em ${messageParts.length} parte(s)`)

    // 11.2. ENVIAR CADA PARTE SEQUENCIALMENTE (FOR TRADICIONAL - NÃO USE MAP/FOREACH)
    console.log(`[v0] ENVIANDO: ${messageParts.length} parte(s) para +${phoneNumber}`)
    
    let sentCount = 0
    let errorCount = 0
    
    // LOOP TRADICIONAL - garante execução sequencial
    for (let i = 0; i < messageParts.length; i++) {
      const parte = messageParts[i]
      const nParte = i + 1
      
      try {
        console.log(`[v0] [${nParte}/${messageParts.length}] Iniciando...`)
        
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
        
        // PASSO 4: ENVIAR MENSAGEM
        console.log(`[v0] [${nParte}/${messageParts.length}] Enviando: "${parte.substring(0, 50)}..."`)
        const success = await sendMessage(
          phoneNumber,
          parte,
          evolutionUrl,
          evolutionInstance,
          evolutionApiKey
        )
        
        if (success) {
          console.log(`[v0] [${nParte}/${messageParts.length}] ✓ ENVIADA`)
          sentCount++
        } else {
          console.error(`[v0] [${nParte}/${messageParts.length}] ✗ FALHA no envio, continuando próxima...`)
          errorCount++
        }
        
        // PASSO 5: ENVIAR PRESENÇA "PAUSED"
        console.log(`[v0] [${nParte}/${messageParts.length}] Parando digitação...`)
        await sendTypingStatus(phoneNumber, evolutionUrl, evolutionInstance, evolutionApiKey, 'paused')
        
        // PASSO 6: AGUARDAR ANTES DA PRÓXIMA PARTE
        if (i < messageParts.length - 1) {
          const betweenDelayMs = getRandomDelay(1, 2)
          const betweenSecs = (betweenDelayMs / 1000).toFixed(1)
          console.log(`[v0] Aguardando ${betweenSecs}s entre partes...`)
          await sleep(betweenDelayMs)
        }
        
      } catch (error) {
        console.error(`[v0] [${nParte}/${messageParts.length}] ERRO: ${error}`)
        errorCount++
        // NUNCA quebrar o loop - continuar com próxima parte
      }
    }
    
    console.log(`[v0] ✓ FLUXO FINALIZADO: ${sentCount}/${messageParts.length} enviadas, ${errorCount} erro(s)`)

      // 12. Salvar mensagens no histórico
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
            content: resposta
          }
        ])
        console.log('[v0] Mensagens salvas no histórico')
      } catch (error) {
        console.error('[v0] Erro ao salvar histórico:', error)
      }

    return new Response(JSON.stringify({ success: true }), { status: 200 })
  } catch (error) {
    console.error('[v0] Erro no webhook:', error)
    return new Response(JSON.stringify({ success: true }), { status: 200 })
  }
}

export async function GET() {
  return new Response(JSON.stringify({ status: 'ok' }), { status: 200 })
}
