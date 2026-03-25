import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { query } = await request.json()

    if (!query || !query.trim()) {
      return NextResponse.json({ error: 'Query é obrigatória' }, { status: 400 })
    }

    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const apiKey = process.env.SERPER_API_KEY
    if (!apiKey) {
      console.error('[v0] SERPER_API_KEY não está configurada')
      return NextResponse.json(
        { error: 'Chave da API Serper não configurada.' },
        { status: 500 }
      )
    }

    // Query simples - sem adicionar whatsapp ou outras palavras
    const searchQuery = query.trim()

    console.log('[v0] Buscando no Google Maps:', searchQuery)

    // Usar endpoint /maps do Serper para buscar empresas reais do Google Meu Negócio
    const mapsResponse = await fetch('https://google.serper.dev/maps', {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: searchQuery,
        gl: 'br',
        hl: 'pt',
      }),
    })

    if (!mapsResponse.ok) {
      console.error('[v0] Erro Serper Maps:', mapsResponse.status)
      throw new Error(`Serper Maps API error: ${mapsResponse.statusText}`)
    }

    const mapsData = await mapsResponse.json()
    const lugares = mapsData.places || []

    console.log('[v0] Resultados do Google Maps:', lugares.length)

    if (lugares.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa encontrada',
        count: 0,
        leads: [],
      })
    }

    // Filtrar - apenas ignorar itens sem nome
    const lugaresValidos = lugares.filter((lugar: any) => lugar.title && lugar.title.trim())

    console.log('[v0] Lugares válidos:', lugaresValidos.length)

    // Separar por telefone disponível
    const comWhatsApp = []
    const semWhatsApp = []

    lugaresValidos.forEach((place: any) => {
      if (place.phoneNumber) {
        comWhatsApp.push(place)
      } else {
        semWhatsApp.push(place)
      }
    })

    // Criar leads (priorizar com WhatsApp)
    const todosLugares = [...comWhatsApp, ...semWhatsApp]

    const leads = todosLugares.map((place: any) => {
      let telefone = 'Não informado'
      let categoria = ''

      if (place.phoneNumber) {
        telefone = place.phoneNumber
      }

      if (place.type) {
        categoria = place.type
      }

      return {
        user_id: user.id,
        nome_empresa: place.title,
        telefone: telefone,
        cidade: 'Brasil',
        termo_busca: query.trim(),
        endereco: place.address || categoria || '',
        created_at: new Date().toISOString(),
      }
    })

    if (leads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhum negócio encontrado',
        count: 0,
        leads: [],
      })
    }

    console.log('[v0] Leads para salvar:', leads.length)

    // Inserir no Supabase
    const { error } = await supabase.from('leads').insert(leads)

    if (error) {
      console.error('[v0] Erro ao salvar leads:', error)
      throw error
    }

    console.log('[v0] Leads salvos com sucesso')

    return NextResponse.json({
      success: true,
      message: `${leads.length} empresas encontradas no Google Maps`,
      count: leads.length,
      leads: leads.slice(0, 10),
      total: leads.length,
      stats: {
        comWhatsApp: comWhatsApp.length,
        semWhatsApp: semWhatsApp.length,
      },
    })
  } catch (error) {
    console.error('[v0] Erro na busca:', error)
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Erro ao buscar leads',
      },
      { status: 500 }
    )
  }
}

