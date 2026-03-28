import { NextRequest, NextResponse } from 'next/server'

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY || ''
const EVOLUTION_INSTANCE = process.env.EVOLUTION_INSTANCE || ''

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { numero, mensagem } = body

    console.log('[v0] Recebido - Número:', numero, '| Mensagem:', mensagem?.substring(0, 50) + '...')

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
      console.error('[v0] Configure EVOLUTION_API_URL com a URL pública do ngrok')
      return NextResponse.json(
        { success: false, error: 'Variáveis de ambiente da Evolution API não configuradas' },
        { status: 500 }
      )
    }

    // Limpar e formatar o número
    const cleanPhone = numero.replace(/\D/g, '')
    const phoneWithCountry = cleanPhone.startsWith('55') ? cleanPhone : '55' + cleanPhone

    // URL correta da Evolution API (sem localhost!)
    const url = `${EVOLUTION_API_URL}/message/sendText/${EVOLUTION_INSTANCE}`

    console.log('[v0] Enviando para Evolution API:', url)
    console.log('[v0] Telefone formatado:', phoneWithCountry)

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': EVOLUTION_API_KEY,
      },
      body: JSON.stringify({
        number: phoneWithCountry,
        text: mensagem,
      }),
    })

    console.log('[v0] Resposta Evolution API - Status:', response.status, response.statusText)

    let data: any = {}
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

    console.log('[v0] Mensagem enviada com sucesso!')
    return NextResponse.json({ success: true, data })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido'
    console.error('[v0] Erro no catch:', errorMessage, error)
    return NextResponse.json({ success: false, error: errorMessage }, { status: 500 })
  }
}
