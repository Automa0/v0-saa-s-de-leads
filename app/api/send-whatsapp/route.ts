import { NextRequest, NextResponse } from 'next/server'

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY || ''
const EVOLUTION_INSTANCE = process.env.EVOLUTION_INSTANCE || ''

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { numero, mensagem, mediaType, mediaUrl, mediaDelay = 3 } = body

    console.log('[v0] Recebido - Número:', numero, '| Mensagem:', mensagem?.substring(0, 50) + '...')
    console.log('[v0] Mídia:', mediaType, mediaUrl, '| Delay entre mensagens:', mediaDelay, 's')

    if (!numero || !mensagem) {
      return NextResponse.json(
        { success: false, error: 'Número e mensagem são obrigatórios' },
        { status: 400 }
      )
    }

    if (!EVOLUTION_API_URL || !EVOLUTION_API_KEY || !EVOLUTION_INSTANCE) {
      console.error('[v0] Variáveis de ambiente não configuradas:', {
        EVOLUTION_API_URL: !!EVOLUTION_API_URL,
        EVOLUTION_API_KEY: !!EVOLUTION_API_KEY,
        EVOLUTION_INSTANCE: !!EVOLUTION_INSTANCE,
      })
      return NextResponse.json(
        { success: false, error: 'Variáveis de ambiente da Evolution API não configuradas' },
        { status: 500 }
      )
    }

    // Limpar e formatar o número
    const cleanPhone = numero.replace(/\D/g, '')
    const phoneWithCountry = cleanPhone.startsWith('55') ? cleanPhone : '55' + cleanPhone

    // Helper function para delay
    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

    // Helper function para enviar texto
    const sendText = async (text: string) => {
      const url = `${EVOLUTION_API_URL}/message/sendText/${EVOLUTION_INSTANCE}`
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'apikey': EVOLUTION_API_KEY },
        body: JSON.stringify({ number: phoneWithCountry, text }),
      })
    }

    // Helper function para enviar mídia
    const sendMedia = async (type: string, url: string) => {
      if (type === 'audio') {
        const endpoint = `${EVOLUTION_API_URL}/message/sendWhatsAppAudio/${EVOLUTION_INSTANCE}`
        return fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': EVOLUTION_API_KEY },
          body: JSON.stringify({ number: phoneWithCountry, audio: url }),
        })
      } else {
        const endpoint = `${EVOLUTION_API_URL}/message/sendMedia/${EVOLUTION_INSTANCE}`
        return fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': EVOLUTION_API_KEY },
          body: JSON.stringify({ 
            number: phoneWithCountry, 
            mediatype: type, 
            media: url,
            // SEM caption - mídia vai separada
          }),
        })
      }
    }

    let response: Response
    let data: any = {}

    // NOVA LÓGICA: TEXTO PRIMEIRO, depois mídia
    if (mediaType && mediaUrl) {
      console.log('[v0] Enviando texto primeiro, depois mídia:', mediaType)
      
      // 1. Enviar TEXTO primeiro
      console.log('[v0] Enviando texto...')
      response = await sendText(mensagem)
      console.log('[v0] Texto enviado - Status:', response.status)
      
      // 2. Aguardar delay configurável
      console.log(`[v0] Aguardando ${mediaDelay}s antes de enviar mídia...`)
      await sleep(mediaDelay * 1000)
      
      // 3. Enviar mídia separada (sem caption)
      console.log('[v0] Enviando mídia...')
      const mediaResponse = await sendMedia(mediaType, mediaUrl)
      console.log('[v0] Mídia enviada - Status:', mediaResponse.status)
      
      if (!mediaResponse.ok) {
        const mediaError = await mediaResponse.json().catch(() => ({ error: 'Erro ao enviar mídia' }))
        console.error('[v0] Erro ao enviar mídia:', mediaError)
      }
    } else {
      // Apenas texto
      console.log('[v0] Enviando apenas texto')
      response = await sendText(mensagem)
    }

    console.log('[v0] Resposta Evolution API - Status:', response.status, response.statusText)

    try {
      data = await response.json()
      console.log('[v0] Dados da Evolution API:', JSON.stringify(data).substring(0, 200))
    } catch {
      data = { error: `HTTP ${response.status}: ${response.statusText}` }
    }

    if (!response.ok) {
      console.error('[v0] Erro da Evolution API:', data)
      return NextResponse.json(
        { success: false, error: data.message || data.error || `Erro ${response.status}` },
        { status: response.status }
      )
    }

    console.log('[v0] Mensagens enviadas com sucesso!')
    return NextResponse.json({ success: true, data })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido'
    console.error('[v0] Erro no catch:', errorMessage, error)
    return NextResponse.json({ success: false, error: errorMessage }, { status: 500 })
  }
}
