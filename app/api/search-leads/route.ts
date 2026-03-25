import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

interface PlaceDetails {
  name: string
  formatted_phone_number: string
  place_id: string
}

function isPhoneBrazilian(phone: string): boolean {
  if (!phone) return false
  return phone.includes('+55') || phone.replace(/\D/g, '').startsWith('55')
}

async function getPlaceDetails(placeId: string, apiKey: string): Promise<PlaceDetails | null> {
  try {
    const response = await fetch(
      `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=name,formatted_phone_number&language=pt&key=${apiKey}`
    )

    if (!response.ok) {
      console.error('[v0] Erro ao obter detalhes do lugar:', response.status)
      return null
    }

    const data = await response.json()

    if (data.result && data.result.name && data.result.formatted_phone_number) {
      return {
        name: data.result.name,
        formatted_phone_number: data.result.formatted_phone_number,
        place_id: placeId,
      }
    }

    return null
  } catch (error) {
    console.error('[v0] Erro no getPlaceDetails:', error)
    return null
  }
}

async function searchPlaces(query: string, apiKey: string, pageToken?: string) {
  try {
    const body: any = {
      query: query,
      region: 'br',
    }

    if (pageToken) {
      body.pagetoken = pageToken
    }

    const response = await fetch(
      'https://maps.googleapis.com/maps/api/place/textsearch/json',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...body,
          key: apiKey,
        }),
      }
    )

    if (!response.ok) {
      console.error('[v0] Erro na busca Google Places:', response.status)
      return { results: [], next_page_token: null }
    }

    const data = await response.json()

    return {
      results: data.results || [],
      next_page_token: data.next_page_token || null,
    }
  } catch (error) {
    console.error('[v0] Erro no searchPlaces:', error)
    return { results: [], next_page_token: null }
  }
}

export async function POST(request: NextRequest) {
  try {
    const { query, pageToken } = await request.json()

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

    const apiKey = process.env.GOOGLE_MAPS_API_KEY
    console.log('[v0] Verificando API Key:', apiKey ? 'Presente' : 'Não encontrada')
    console.log('[v0] Env vars disponíveis:', Object.keys(process.env).filter(k => k.includes('GOOGLE') || k.includes('MAPS')))
    
    if (!apiKey) {
      console.error('[v0] GOOGLE_MAPS_API_KEY não está configurada')
      return NextResponse.json(
        { error: 'Google Maps API não está configurada. Configure a variável GOOGLE_MAPS_API_KEY nas Settings > Vars' },
        { status: 500 }
      )
    }

    console.log('[v0] Buscando: ', query)

    // ETAPA 1: Text Search
    const searchResult = await searchPlaces(query, apiKey, pageToken)
    const { results, next_page_token } = searchResult

    console.log('[v0] Resultados encontrados:', results.length)

    if (results.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa encontrada',
        count: 0,
        leads: [],
        next_page_token: null,
      })
    }

    // ETAPA 2: Obter detalhes (nome + telefone) para cada resultado
    const validLeads: PlaceDetails[] = []
    const seenPlaceIds = new Set<string>()

    // Fazer requisições em paralelo com limite (5 por vez)
    const batchSize = 5
    for (let i = 0; i < results.length; i += batchSize) {
      const batch = results.slice(i, i + batchSize)
      const detailsPromises = batch.map((place: any) =>
        getPlaceDetails(place.place_id, apiKey)
      )

      const details = await Promise.all(detailsPromises)

      for (const detail of details) {
        if (detail && isPhoneBrazilian(detail.formatted_phone_number)) {
          // Evitar duplicados
          if (!seenPlaceIds.has(detail.place_id)) {
            validLeads.push(detail)
            seenPlaceIds.add(detail.place_id)
          }
        }
      }
    }

    console.log('[v0] Leads válidos com telefone:', validLeads.length)

    if (validLeads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa com telefone encontrada',
        count: 0,
        leads: [],
        next_page_token: null,
      })
    }

    // Preparar leads para banco de dados
    const leads = validLeads.map((place) => ({
      user_id: user.id,
      nome_empresa: place.name,
      telefone: place.formatted_phone_number,
      cidade: 'Brasil',
      termo_busca: query.trim(),
      endereco: '',
      created_at: new Date().toISOString(),
    }))

    // Salvar no banco apenas os novos
    const { error } = await supabase.from('leads').insert(leads)

    if (error) {
      console.error('[v0] Erro ao salvar leads:', error)
      // Não falhar se o erro for por duplicação de chave, apenas retornar os leads
      if (!error.message.includes('duplicate')) {
        throw error
      }
    }

    console.log('[v0] Leads salvos com sucesso')

    return NextResponse.json({
      success: true,
      message: `${leads.length} empresas encontradas`,
      count: leads.length,
      leads: leads,
      total: leads.length,
      next_page_token: next_page_token,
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
