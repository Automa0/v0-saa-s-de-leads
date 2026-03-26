import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

const EVOLUTION_API_URL = process.env.EVOLUTION_API_URL || 'http://localhost:8083'
const EVOLUTION_API_KEY = process.env.EVOLUTION_API_KEY || 'F4C2180C2787-4EA2-B915-59A306E68727'
const EVOLUTION_INSTANCE = process.env.EVOLUTION_INSTANCE || '23986d44-fe5e-441e-a4a1-1d7f8674ed0c'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const { numero, mensagem } = await request.json()

    if (!numero || !mensagem) {
      return NextResponse.json({ error: 'Número e mensagem são obrigatórios' }, { status: 400 })
    }

    // Limpar e formatar o número
    const cleanPhone = numero.replace(/\D/g, '')
    const phoneWithCountry = cleanPhone.startsWith('55') ? cleanPhone : '55' + cleanPhone

    console.log('[v0] Enviando WhatsApp para:', phoneWithCountry)
    console.log('[v0] Evolution API URL:', EVOLUTION_API_URL)

    const response = await fetch(
      `${EVOLUTION_API_URL}/message/sendText/${EVOLUTION_INSTANCE}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: EVOLUTION_API_KEY,
        },
        body: JSON.stringify({
          number: phoneWithCountry,
          text: mensagem,
        }),
      }
    )

    const data = await response.json()
    console.log('[v0] Resposta Evolution API:', JSON.stringify(data))

    if (!response.ok) {
      console.error('[v0] Erro Evolution API:', response.status, data)
      return NextResponse.json(
        { error: `Erro ao enviar mensagem: ${data.message || response.status}` },
        { status: response.status }
      )
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('[v0] Erro ao enviar WhatsApp:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro desconhecido' },
      { status: 500 }
    )
  }
}
