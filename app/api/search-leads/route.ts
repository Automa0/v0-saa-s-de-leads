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
    const params = new URLSearchParams({
      place_id: placeId,
      fields: 'name,formatted_phone_number',
      language: 'pt-BR',
      key: apiKey,
    })

    const url = `https://maps.googleapis.com/maps/api/place/details/json?${params.toString()}`

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })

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
  // Construir query string (GET, não POST)
  const params = new URLSearchParams({
    query: query,
    region: 'br',
    language: 'pt-BR',
    key: apiKey,
  })

  if (pageToken) {
    params.append('pagetoken', pageToken)
  }

  const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?${params.toString()}`
  
  console.log('=== GOOGLE PLACES API REQUEST ===')
  console.log('Query:', query)
  console.log('URL completa:', url)
  console.log('API Key (primeiros 10 chars):', apiKey.substring(0, 10) + '...')

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  })

  const data = await response.json()
  
  console.log('=== GOOGLE PLACES API RESPONSE ===')
  console.log('HTTP Status:', response.status)
  console.log('API Status:', data.status)
  console.log('Error Message:', data.error_message || 'Nenhum')
  console.log('Resultados:', data.results?.length || 0)
  console.log('Response completa:', JSON.stringify(data, null, 2))

  // Retornar resposta completa para o frontend
  return {
    results: data.results || [],
    next_page_token: data.next_page_token || null,
    status: data.status,
    error_message: data.error_message || null,
    raw_response: data,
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

    const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim()
    console.log('[v0] Verificando API Key:', apiKey ? 'Presente' : 'Não encontrada')
    console.log('[v0] Comprimento da chave:', apiKey?.length || 0)
    
    if (!apiKey) {
      console.error('[v0] GOOGLE_PLACES_API_KEY não está configurada')
      return NextResponse.json(
        { error: 'Google Places API não está configurada. Configure a variável GOOGLE_PLACES_API_KEY nas Settings > Vars' },
        { status: 500 }
      )
    }

    console.log('=== INÍCIO DA BUSCA ===')
    console.log('Query do usuário:', query)
    console.log('Variável de ambiente usada: GOOGLE_PLACES_API_KEY')
    console.log('API Key presente:', !!apiKey)
    console.log('API Key comprimento:', apiKey.length)
    console.log('API Key (primeiros 10 chars):', apiKey.substring(0, 10) + '...')

    // Query simples - sem adicionar "empresas brasil"
    const finalQuery = query.trim()

    // ETAPA 1: Fazer busca no Google Places
    const searchResult = await searchPlaces(finalQuery, apiKey, pageToken)
    const { results, next_page_token, status, error_message, raw_response } = searchResult

    // TRANSPARÊNCIA TOTAL: Se status != OK, retornar erro explícito
    if (status !== 'OK' && status !== 'ZERO_RESULTS') {
      console.error('=== ERRO DA API GOOGLE ===')
      console.error('Status:', status)
      console.error('Error Message:', error_message)
      
      return NextResponse.json({
        success: false,
        error: `Erro da API: ${status} - ${error_message || 'Sem mensagem de erro'}`,
        api_status: status,
        api_error_message: error_message,
        api_response: raw_response,
        env_var_used: 'GOOGLE_PLACES_API_KEY',
        api_key_present: !!apiKey,
        api_key_length: apiKey.length,
      }, { status: 500 })
    }

    // ZERO_RESULTS é válido - busca funcionou mas não encontrou nada
    if (status === 'ZERO_RESULTS' || results.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa encontrada (ZERO_RESULTS)',
        count: 0,
        leads: [],
        next_page_token: null,
        api_status: status,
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
