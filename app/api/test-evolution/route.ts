import { NextResponse } from 'next/server'

export async function GET() {
  const apiUrl = 'https://dishevelled-nonfalteringly-daniel.ngrok-free.dev/instance/fetchInstances'
  const apiKey = 'F4C2180C2787-4EA2-B915-59A306E68727'

  console.log('[v0] Testando conexão com Evolution API...')
  console.log('[v0] URL:', apiUrl)

  try {
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'apikey': apiKey,
        'Content-Type': 'application/json',
      },
    })

    console.log('[v0] Status da resposta:', response.status, response.statusText)

    const data = await response.json()
    console.log('[v0] Dados retornados:', JSON.stringify(data, null, 2))

    return NextResponse.json({
      success: true,
      status: response.status,
      statusText: response.statusText,
      data: data,
    })
  } catch (error) {
    console.error('[v0] Erro ao conectar:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Erro desconhecido',
    }, { status: 500 })
  }
}
