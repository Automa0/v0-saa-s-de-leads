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

    const searchQuery = query.trim()
    console.log('[v0] Iniciando busca paginada:', searchQuery)

    let allResults = []
    let page = 1
    let hasMore = true
    const maxPages = 20 // Aumentado para buscar mais resultados
    const maxResults = 200 // Limite máximo de leads

    while (hasMore && page <= maxPages) {
      console.log('[v0] Buscando página:', page)

      if (allResults.length >= maxResults) {
        console.log('[v0] Limite máximo de resultados atingido:', allResults.length)
        break
      }

      try {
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

        console.log('[v0] Status resposta Serper:', mapsResponse.status)

        if (!mapsResponse.ok) {
          const errorText = await mapsResponse.text()
          console.error('[v0] Erro Serper página', page, ':', mapsResponse.status)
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

        console.log('[v0] Resultados página', page, ':', places.length)

        if (places.length === 0) {
          hasMore = false
        } else {
          allResults.push(...places)
          page++
        }
      } catch (fetchError) {
        console.error('[v0] Erro ao buscar página', page, ':', fetchError)
        hasMore = false
        break
      }
    }

    console.log('[v0] Total de resultados:', allResults.length)

    if (allResults.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa encontrada',
        count: 0,
        leads: [],
      })
    }

    const empresasBR = allResults.filter((place: any) => {
      if (!place.title?.trim()) return false
      if (place.phoneNumber) {
        return isPhoneBrazilian(place.phoneNumber)
      }
      return true
    })

    console.log('[v0] Empresas brasileiras:', empresasBR.length)

    const comContato: any[] = []
    const semContato: any[] = []

    empresasBR.forEach((place: any) => {
      if (place.phoneNumber && isPhoneBrazilian(place.phoneNumber)) {
        comContato.push(place)
      } else {
        semContato.push(place)
      }
    })

    console.log('[v0] Com contato:', comContato.length, '| Sem contato:', semContato.length)

    const todosLugares = [...comContato, ...semContato]

    const leads = todosLugares.map((place: any) => ({
      user_id: user.id,
      nome_empresa: place.title,
      telefone: place.phoneNumber && isPhoneBrazilian(place.phoneNumber) ? place.phoneNumber : 'Não informado',
      cidade: 'Brasil',
      termo_busca: searchQuery,
      endereco: place.address || place.type || '',
      created_at: new Date().toISOString(),
    }))

    if (leads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa brasileira encontrada',
        count: 0,
        leads: [],
      })
    }

    console.log('[v0] Leads para salvar:', leads.length)

    const { error } = await supabase.from('leads').insert(leads)

    if (error) {
      console.error('[v0] Erro ao salvar leads:', error)
      throw error
    }

    console.log('[v0] Leads salvos com sucesso')

    return NextResponse.json({
      success: true,
      message: `${leads.length} empresas encontradas`,
      count: leads.length,
      leads: leads, // Retornar TODOS os leads, não limitar a 10
      total: leads.length,
      stats: {
        comContato: comContato.length,
        semContato: semContato.length,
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
