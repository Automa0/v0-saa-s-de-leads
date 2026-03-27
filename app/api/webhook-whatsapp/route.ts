import { createClient } from '@/lib/supabase/server'

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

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
      .select('ai_instruction, ai_rules, ai_context_url')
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

    const sendResponse = await fetch(
      `${evolutionUrl}/message/sendText/${evolutionInstance}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': evolutionApiKey || ''
        },
        body: JSON.stringify({
          number: phoneNumber,
          text: resposta
        })
      }
    )

    if (!sendResponse.ok) {
      console.error('[v0] Erro ao enviar via Evolution:', await sendResponse.text())
    } else {
      console.log('[v0] Resposta enviada com sucesso')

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
