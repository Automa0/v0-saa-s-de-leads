import { createClient } from '@/lib/supabase/server'

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function callAI(
  message: string,
  model: string,
  systemPrompt: string
): Promise<string> {
  if (model === 'openai') {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message }
        ],
        temperature: 0.7,
        max_tokens: 500
      })
    })

    const data = await response.json()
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
        messages: [{ role: 'user', content: message }]
      })
    })

    const data = await response.json()
    return data?.content?.[0]?.text || ''
  } else if (model === 'groq') {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'mixtral-8x7b-32768',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message }
        ],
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

    // Verificar se tem mensagem
    if (!msg) {
      console.log('[v0] Mensagem vazia, ignorando')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    console.log('[v0] Processando mensagem de:', remoteJid)

    // Extrair número do remoteJid (formato: 5511999999999@s.whatsapp.net)
    const recipientNumber = remoteJid.replace('@s.whatsapp.net', '').replace(/\D/g, '')
    
    // Buscar usuario pelo número (se tiver salvo com esse número como contact)
    // Para este MVP, usamos a primeira configuração (pode ser melhorado depois)
    const supabase = await createClient()

    const { data: configs } = await supabase
      .from('ai_config')
      .select('*')
      .limit(1)

    const config = configs?.[0]

    if (!config) {
      console.log('[v0] Nenhuma configuração de IA encontrada')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    console.log('[v0] Usando configuração:', config.ai_model)

    // Gerar resposta com IA configurada
    let resposta = ''
    try {
      resposta = await callAI(msg, config.ai_model, config.system_prompt)
    } catch (error) {
      console.error('[v0] Erro ao chamar IA:', error)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    if (!resposta) {
      console.error('[v0] Resposta vazia da IA')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // Validar contra palavras proibidas
    if (config.forbidden_words && config.forbidden_words.length > 0) {
      const containsForbidden = config.forbidden_words.some(word =>
        resposta.toLowerCase().includes(word.toLowerCase())
      )

      if (containsForbidden) {
        console.log('[v0] Resposta contém palavras proibidas, não enviando')
        return new Response(JSON.stringify({ success: true }), { status: 200 })
      }
    }

    console.log('[v0] Resposta gerada:', resposta)

    // Aplicar delay humanizado se ativado
    if (config.humanized_delay && config.delay_min && config.delay_max) {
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
