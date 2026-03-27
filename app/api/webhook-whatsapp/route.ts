import { createClient } from '@/lib/supabase/server'

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function callAI(
  message: string,
  model: string,
  aiInstruction: string = '',
  aiRules: string = '',
  aiStyle: string = '',
  conversationHistory: Array<{ role: string; content: string }> = []
): Promise<string> {
  // Montar o system prompt exatamente conforme solicitado
  const systemPrompt = `${aiInstruction}

REGRAS IMPORTANTES:
${aiRules}

ESTILO:
${aiStyle}`

  console.log('[v0] System Prompt completo:\n', systemPrompt)

  if (model === 'openai') {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory,
      { role: 'user', content: message }
    ]

    console.log('[v0] ENVIANDO PARA OPENAI:')
    console.log('[v0] Total de mensagens:', messages.length)
    console.log('[v0] Sistema prompt incluído: SIM')
    console.log('[v0] Histórico de mensagens:', conversationHistory.length)
    console.log('[v0] Estrutura de messages:')
    messages.forEach((m, i) => {
      console.log(`[v0]   [${i}] role=${m.role}, content_length=${m.content.length}`)
    })
    console.log('[v0] ENVIANDO REQUEST:', JSON.stringify({
      model: 'gpt-4o-mini',
      messages: messages.map(m => ({ role: m.role, content: m.content.substring(0, 50) + '...' })),
      temperature: 0.7,
      max_tokens: 500
    }))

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

    const data = await response.json()
    console.log('[v0] RESPOSTA OPENAI:', data?.choices?.[0]?.message?.content?.substring(0, 100) || 'VAZIA')
    if (data?.error) {
      console.error('[v0] ERRO OPENAI:', data.error)
    }
    return data?.choices?.[0]?.message?.content || ''
  } else if (model === 'claude') {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY || '',
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 500,
        system: systemPrompt,
        messages: [
          ...conversationHistory,
          { role: 'user', content: message }
        ]
      })
    })

    const data = await response.json()
    return data?.content?.[0]?.text || ''
  } else if (model === 'groq') {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory,
      { role: 'user', content: message }
    ]

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'mixtral-8x7b-32768',
        messages,
        temperature: 0.7,
        max_tokens: 500
      })
    })

    const data = await response.json()
    return data?.choices?.[0]?.message?.content || ''
  }

  return ''
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    console.log('[v0] Webhook recebido:', JSON.stringify(body, null, 2))

    const msg = body?.data?.message?.conversation
    const fromMe = body?.data?.key?.fromMe
    const remoteJid = body?.data?.key?.remoteJid

    // Ignorar mensagens enviadas pelo próprio sistema (fromMe === true)
    // Processar apenas mensagens de clientes (fromMe === false)
    if (fromMe === true) {
      console.log('[v0] Ignorando mensagem própria (fromMe=true)')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // Verificar se tem mensagem e se não está vazia
    if (!msg || msg.trim() === '') {
      console.log('[v0] Mensagem vazia, ignorando')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    console.log('[v0] Processando mensagem de:', remoteJid, 'Conteúdo:', msg)

    // Extrair número do remoteJid (formato: 5511999999999@s.whatsapp.net)
    const recipientNumber = remoteJid.replace('@s.whatsapp.net', '').replace(/\D/g, '')
    
    // Buscar a primeira configuração da tabela config usando .single()
    const supabase = await createClient()

    const { data: config, error: configError } = await supabase
      .from('config')
      .select('*')
      .limit(1)
      .single()

    console.log('[v0] Query config result:', config)
    if (configError) console.log('[v0] Config error:', configError)

    if (!config) {
      console.log('[v0] Nenhuma configuração de IA encontrada na tabela config')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    console.log('[v0] Configuração encontrada')
    console.log('[v0] CONFIG COMPLETA:', JSON.stringify(config))
    console.log('[v0] AI Instruction:', config.ai_instruction)
    console.log('[v0] AI Rules:', config.ai_rules)
    console.log('[v0] AI Style:', config.ai_style)

    // Usar apenas OpenAI como modelo
    const aiModel = 'openai'
    
    // Usar fallback robusto se os campos estiverem vazios
    const DEFAULT_SYSTEM_PROMPT = `Você é um assistente especializado no sistema OS Digital Plus.
Seu objetivo é ajudar o usuário a entender e testar o sistema gratuitamente.

Sempre conduza a conversa para mostrar o valor do sistema.
Nunca responda de forma genérica.`

    const aiInstruction = config.ai_instruction?.trim() 
      ? config.ai_instruction 
      : DEFAULT_SYSTEM_PROMPT

    const aiRules = config.ai_rules?.trim() 
      ? config.ai_rules 
      : 'Nunca compartilhe dados de outros usuários. Nunca faça promessas que não pode cumprir.'

    const aiStyle = config.ai_style?.trim() 
      ? config.ai_style 
      : 'Comunicação profissional, amigável e direta. Use português claro.'

    console.log('[v0] SYSTEM PROMPT FINAL:')
    console.log('[v0] Instruction:', aiInstruction.substring(0, 50) + '...')
    console.log('[v0] Rules:', aiRules.substring(0, 50) + '...')
    console.log('[v0] Style:', aiStyle.substring(0, 50) + '...')

    // Buscar histórico de conversa das últimas 24 horas (últimas 10 mensagens)
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    
    const { data: history, error: historyError } = await supabase
      .from('messages')
      .select('*')
      .eq('phone_number', recipientNumber)
      .gte('created_at', twentyFourHoursAgo)
      .order('created_at', { ascending: true })
      .limit(10)

    console.log('[v0] Histórico encontrado:', history?.length || 0, 'mensagens')
    if (historyError) console.log('[v0] History error:', historyError)

    // Converter histórico para formato de conversa
    const conversationHistory = (history || []).map(msg => ({
      role: msg.role,
      content: msg.content
    }))

    console.log('[v0] FINAL MESSAGES ARRAY:')
    console.log('[v0] - System prompt: OK')
    console.log('[v0] - History messages:', conversationHistory.length)
    console.log('[v0] - User message: OK')
    console.log('[v0] - AI Instruction length:', aiInstruction.length)
    console.log('[v0] - AI Rules length:', aiRules.length)
    console.log('[v0] - AI Style length:', aiStyle.length)

    // Gerar resposta com OpenAI (agora com histórico de conversa)
    let resposta = ''
    try {
      console.log('[v0] ANTES DE CHAMAR IA:')
      console.log('[v0] - Mensagem:', msg.substring(0, 50))
      console.log('[v0] - Modelo:', aiModel)
      console.log('[v0] - Histórico:', conversationHistory.length, 'mensagens')
      console.log('[v0] - Instruction:', aiInstruction.substring(0, 30) + '...')
      console.log('[v0] - Rules:', aiRules.substring(0, 30) + '...')
      console.log('[v0] - Style:', aiStyle.substring(0, 30) + '...')
      resposta = await callAI(msg, aiModel, aiInstruction, aiRules, aiStyle, conversationHistory)
      console.log('[v0] Resposta recebida:', resposta.substring(0, 100))
    } catch (error) {
      console.error('[v0] Erro ao chamar IA:', error)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    if (!resposta) {
      console.error('[v0] Resposta vazia da IA')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    console.log('[v0] Resposta gerada:', resposta)

    // Aplicar delay humanizado se configurado
    if (config.delay_min && config.delay_max) {
      const delayMs = Math.random() * (config.delay_max * 1000 - config.delay_min * 1000) + config.delay_min * 1000
      console.log(`[v0] Aguardando ${Math.round(delayMs / 1000)}s antes de enviar...`)
      await sleep(delayMs)
    }

    // Enviar resposta via Evolution API
    const evolutionUrl = process.env.EVOLUTION_API_URL || 'http://localhost:8083'
    const evolutionInstance = process.env.EVOLUTION_INSTANCE || 'System'
    const evolutionApiKey = process.env.EVOLUTION_API_KEY

    console.log('[v0] Enviando para Evolution:', evolutionUrl, evolutionInstance)

    const sendResponse = await fetch(
      `${evolutionUrl}/message/sendText/${evolutionInstance}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': evolutionApiKey || ''
        },
        body: JSON.stringify({
          number: recipientNumber,
          text: resposta
        })
      }
    )

    if (!sendResponse.ok) {
      const errorText = await sendResponse.text()
      console.error('[v0] Erro ao enviar resposta via Evolution:', errorText)
    } else {
      console.log('[v0] Resposta enviada com sucesso para:', remoteJid)
      
      // Salvar ambas as mensagens no banco de dados
      try {
        await supabase.from('messages').insert([
          {
            phone_number: recipientNumber,
            role: 'user',
            content: msg
          },
          {
            phone_number: recipientNumber,
            role: 'assistant',
            content: resposta
          }
        ])
        console.log('[v0] Mensagens salvas no histórico')
      } catch (error) {
        console.error('[v0] Erro ao salvar mensagens no histórico:', error)
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  } catch (error) {
    console.error('[v0] Erro no webhook:', error)
    return new Response(JSON.stringify({ success: true }), { status: 200 })
  }
}

export async function GET() {
  return new Response(JSON.stringify({ status: 'ok' }), { status: 200 })
}
