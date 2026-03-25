import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

function isPhoneBrazilian(phone: string): boolean {
  if (!phone) return false
  const numero = phone.replace(/\D/g, '')
  // Telefone brasileiro: começa com 55 ou tem 10-11 dígitos
  return numero.startsWith('55') || (numero.length >= 10 && numero.length <= 11)
}

function gerarLinkWhatsApp(phone: string): string {
  const numero = phone.replace(/\D/g, '')
  if (!numero.startsWith('55')) {
    return `https://wa.me/55${numero}`
  }
  return `https://wa.me/${numero}`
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

    // Query limpa - sem modificar intenção
    const searchQuery = query.trim()

    console.log('[v0] Iniciando busca paginada no Google Maps:', searchQuery)

    // Paginação: buscar todas as páginas
    let allResults = []
    let page = 1
    let hasMore = true
    const maxPages = 5 // Limite para não fazer muitas requisições

    while (hasMore && page <= maxPages) {
      console.log('[v0] Buscando página:', page)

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
          location: 'Brazil',
          page: page,
        }),
      })

      if (!mapsResponse.ok) {
        console.error('[v0] Erro Serper Maps página', page, ':', mapsResponse.status)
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

    // Filtrar apenas empresas brasileiras (com telefone brasileiro)
    const empresasBR = allResults.filter((place: any) => {
      if (!place.title || !place.title.trim()) return false
      // Se tem telefone, deve ser brasileiro
      if (place.phoneNumber) {
        return isPhoneBrazilian(place.phoneNumber)
      }
      // Se não tem telefone, aceita (para a seção "sem contato")
      return true
    })

    console.log('[v0] Empresas brasileiras:', empresasBR.length)

    // Separar com e sem contato
    const comContato = []
    const semContato = []

    empresasBR.forEach((place: any) => {
      if (place.phoneNumber && isPhoneBrazilian(place.phoneNumber)) {
        comContato.push(place)
      } else {
        semContato.push(place)
      }
    })

    console.log('[v0] Com contato:', comContato.length, '| Sem contato:', semContato.length)

    // Criar leads (priorizar com contato)
    const todosLugares = [...comContato, ...semContato]

    const leads = todosLugares.map((place: any) => {
      let telefone = 'Não informado'
      let whatsappLink = null

      if (place.phoneNumber && isPhoneBrazilian(place.phoneNumber)) {
        telefone = place.phoneNumber
        whatsappLink = gerarLinkWhatsApp(place.phoneNumber)
      }

      return {
        user_id: user.id,
        nome_empresa: place.title,
        telefone: telefone,
        cidade: 'Brasil',
        termo_busca: searchQuery,
        endereco: place.address || place.type || '',
        created_at: new Date().toISOString(),
      }
    })

    if (leads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa brasileira encontrada',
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
      message: `${leads.length} empresas brasileiras encontradas no Google Maps`,
      count: leads.length,
      leads: leads.slice(0, 10),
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

