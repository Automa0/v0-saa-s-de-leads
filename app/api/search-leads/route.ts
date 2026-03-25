import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

function isPhoneBrazilian(phone: string): boolean {
  if (!phone) return false
  const numero = phone.replace(/\D/g, '')
  return numero.startsWith('55') || (numero.length >= 10 && numero.length <= 11)
}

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

    // Montar query: adicionar "Brasil" no final
    const searchQuery = `${query.trim()} Brasil`
    console.log('[v0] Query de busca (Google Maps):', searchQuery)

    let allPlaces = []
    let page = 1
    let hasMore = true
    const maxPages = 10
    const maxResults = 200

    while (hasMore && page <= maxPages) {
      console.log('[v0] Buscando página:', page)

      if (allPlaces.length >= maxResults) {
        console.log('[v0] Limite máximo de resultados atingido:', allPlaces.length)
        break
      }

      try {
        // Usar endpoint /maps (Google Maps places_results)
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
            page: page,
          }),
        })

        console.log('[v0] Status resposta Serper Maps:', mapsResponse.status)

        if (!mapsResponse.ok) {
          console.error('[v0] Erro Serper Maps página', page, ':', mapsResponse.status)
          hasMore = false
          break
        }

        const contentType = mapsResponse.headers.get('content-type')
        if (!contentType?.includes('application/json')) {
          console.error('[v0] Resposta não é JSON. Content-Type:', contentType)
          hasMore = false
          break
        }

        const mapsData = await mapsResponse.json()
        const places = mapsData.places || []

        console.log('[v0] Resultados Google Maps página', page, ':', places.length)

        if (places.length === 0) {
          hasMore = false
        } else {
          allPlaces.push(...places)
          page++
        }
      } catch (fetchError) {
        console.error('[v0] Erro ao buscar página', page, ':', fetchError)
        hasMore = false
        break
      }
    }

    console.log('[v0] Total de resultados Google Maps:', allPlaces.length)

    if (allPlaces.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa encontrada no Google Maps',
        count: 0,
        leads: [],
      })
    }

    // FILTRO CRÍTICO: Validar que CADA lugar tem name E phone
    const leadsValidos = allPlaces
      .filter((place: any) => {
        // Deve ter nome
        if (!place.title?.trim()) {
          console.log('[v0] Descartado - sem nome:', place)
          return false
        }
        // Deve ter telefone
        if (!place.phoneNumber?.trim()) {
          console.log('[v0] Descartado - sem telefone:', place.title)
          return false
        }
        // Telefone deve ser válido (brasileiro)
        if (!isPhoneBrazilian(place.phoneNumber)) {
          console.log('[v0] Descartado - telefone inválido:', place.title, place.phoneNumber)
          return false
        }
        return true
      })
      .map((place: any) => ({
        title: place.title,
        phoneNumber: place.phoneNumber,
        address: place.address || '',
      }))

    console.log('[v0] Leads válidos com name + phone:', leadsValidos.length)

    if (leadsValidos.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa com telefone encontrada',
        count: 0,
        leads: [],
      })
    }

    console.log('[v0] Leads para salvar:', leadsValidos.length)

    // Preparar leads para banco de dados
    const leads = leadsValidos.map((place: any) => ({
      user_id: user.id,
      nome_empresa: place.title,
      telefone: place.phoneNumber,
      cidade: 'Brasil',
      termo_busca: query.trim(),
      endereco: place.address || '',
      created_at: new Date().toISOString(),
    }))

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
      leads: leads,
      total: leads.length,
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

