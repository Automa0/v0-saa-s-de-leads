import { createClient } from '@/lib/supabase/server'

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function POST(req: Request) {
  try {
    const body = await req.json()

    // 1. Processar apenas evento "messages.upsert"
    if (body?.event !== 'messages.upsert') {
      console.log('[v0] Ignorado: evento não é messages.upsert')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 2. Extrair mensagem corretamente
    const msg = body?.data?.messages?.[0]
    
    if (!msg) {
      console.log('[v0] Ignorado: mensagem não existe')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // Ignorar se fromMe === true
    if (msg.key?.fromMe === true) {
      console.log('[v0] Ignorado: mensagem própria (fromMe=true)')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 3. Extrair texto de conversation ou extendedTextMessage?.text
    const texto =
      msg.message?.conversation ||
      msg.message?.extendedTextMessage?.text

    // Ignorar se não tiver texto
    if (!texto || texto.trim() === '') {
      console.log('[v0] Ignorado: sem texto válido')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    console.log('[v0] Mensagem recebida:', texto)

    // 4. Buscar configuração no banco
    const supabase = await createClient()
    const { data: config, error: configError } = await supabase
      .from('config')
      .select('ai_instruction, ai_rules, ai_style')
      .limit(1)
      .single()

    if (configError || !config) {
      console.error('[v0] Erro ao buscar config:', configError)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 5. Montar system prompt
    const systemPrompt = `${config.ai_instruction}

REGRAS IMPORTANTES:
${config.ai_rules}

ESTILO:
${config.ai_style}`

    // 6. Montar messages
    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: texto }
    ]

    // 7. LOG OBRIGATÓRIO
    console.log('[v0] SYSTEM PROMPT:', systemPrompt)
    console.log('[v0] MESSAGES FINAL:', JSON.stringify(messages, null, 2))

    // 8. Chamar OpenAI corretamente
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

    // 9. Receber resposta da IA
    const resposta = data?.choices?.[0]?.message?.content

    if (!resposta) {
      console.error('[v0] Erro: resposta vazia da IA', data?.error)
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    // 11. Logar resposta
    console.log('[v0] RESPOSTA IA:', resposta)

    // 10. Enviar resposta para o WhatsApp
    const remoteJid = msg.key?.remoteJid
    const recipientNumber = remoteJid?.replace('@s.whatsapp.net', '').replace(/\D/g, '')

    if (!recipientNumber) {
      console.error('[v0] Erro: número inválido')
      return new Response(JSON.stringify({ success: true }), { status: 200 })
    }

    const evolutionUrl = process.env.EVOLUTION_API_URL || 'http://localhost:8083'
    const evolutionInstance = process.env.EVOLUTION_INSTANCE || 'System'
    const evolutionApiKey = process.env.EVOLUTION_API_KEY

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
      console.error('[v0] Erro ao enviar via Evolution:', await sendResponse.text())
    } else {
      console.log('[v0] Resposta enviada com sucesso')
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
