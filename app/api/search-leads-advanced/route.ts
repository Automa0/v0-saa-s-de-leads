import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

interface SearchFilters {
  nicho: string
  regiao: string
  estado: string
  cidade: string
  type: 'cidade' | 'estado' | 'regiao' | 'brasil'
}

function isPhoneBrazilian(phone: string): boolean {
  if (!phone) return false
  const numero = phone.replace(/\D/g, '')
  return numero.startsWith('55') || (numero.length >= 10 && numero.length <= 11)
}

// Mapeamento de regiões para estados
const ESTADOS_POR_REGIAO: Record<string, string[]> = {
  sudeste: ['SP', 'RJ', 'MG', 'ES'],
  sul: ['RS', 'SC', 'PR'],
  nordeste: ['BA', 'CE', 'PE', 'MA', 'RN', 'PB', 'AL', 'SE'],
  norte: ['AM', 'PA', 'RO', 'AC', 'AP', 'RR', 'TO'],
  'centro-oeste': ['GO', 'MT', 'MS', 'DF'],
}

// Principais cidades por estado
const CIDADES_POR_ESTADO: Record<string, string[]> = {
  SP: ['São Paulo', 'Campinas', 'Santos', 'Sorocaba', 'Jundiaí', 'Ribeirão Preto', 'São José dos Campos'],
  RJ: ['Rio de Janeiro', 'Niterói', 'Duque de Caxias', 'Nova Iguaçu', 'Rio das Ostras', 'Campos dos Goitacazes'],
  MG: ['Belo Horizonte', 'Uberlândia', 'Contagem', 'Betim', 'Montes Claros', 'Divinópolis'],
  ES: ['Vitória', 'Vila Velha', 'Cariacica', 'Serra', 'Linhares'],
  RS: ['Porto Alegre', 'Caxias do Sul', 'Pelotas', 'Santa Maria', 'Rio Grande', 'Novo Hamburgo'],
  SC: ['Florianópolis', 'Blumenau', 'Joinville', 'Chapecó', 'Itajaí'],
  PR: ['Curitiba', 'Londrina', 'Maringá', 'Cascavel', 'Ponta Grossa', 'Foz do Iguaçu'],
  BA: ['Salvador', 'Feira de Santana', 'Vitória da Conquista', 'Ilhéus', 'Camaçari'],
  CE: ['Fortaleza', 'Caucaia', 'Juazeiro do Norte', 'Maracanaú', 'Sobral'],
  PE: ['Recife', 'Jaboatão', 'Olinda', 'Caruaru', 'Petrolina'],
  MA: ['São Luís', 'Imperatriz', 'São José de Ribamar'],
  RN: ['Natal', 'Mossoró', 'Parnamirim'],
  PB: ['João Pessoa', 'Campina Grande'],
  AL: ['Maceió', 'Rio Largo'],
  SE: ['Aracaju'],
  AM: ['Manaus', 'Itacoatiara'],
  PA: ['Belém', 'Ananindeua', 'Marabá'],
  RO: ['Porto Velho', 'Ji-Paraná'],
  AC: ['Rio Branco', 'Cruzeiro do Sul'],
  AP: ['Macapá'],
  RR: ['Boa Vista'],
  TO: ['Palmas', 'Araguaína'],
  GO: ['Goiânia', 'Anápolis', 'Aparecida de Goiânia'],
  MT: ['Cuiabá', 'Várzea Grande', 'Rondonópolis'],
  MS: ['Campo Grande', 'Dourados', 'Três Lagoas'],
  DF: ['Brasília'],
}

async function searchPlacesByCity(nicho: string, cidade: string, apiKey: string) {
  const query = `${nicho} ${cidade}`
  const params = new URLSearchParams({
    query,
    region: 'br',
    language: 'pt-BR',
    key: apiKey,
  })

  const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?${params.toString()}`

  try {
    const response = await fetch(url, { method: 'GET' })
    const data = await response.json()

    if (data.status !== 'OK' || !data.results) {
      return []
    }

    return data.results
  } catch (err) {
    console.error(`[v0] Erro ao buscar em ${cidade}:`, err)
    return []
  }
}

async function getPlaceDetails(placeId: string, apiKey: string) {
  const params = new URLSearchParams({
    place_id: placeId,
    fields: 'name,formatted_phone_number,formatted_address',
    language: 'pt-BR',
    key: apiKey,
  })

  const url = `https://maps.googleapis.com/maps/api/place/details/json?${params.toString()}`

  try {
    const response = await fetch(url, { method: 'GET' })
    const data = await response.json()

    if (data.status === 'OK' && data.result) {
      return data.result
    }
    return null
  } catch (err) {
    return null
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const filters: SearchFilters = await request.json()
    const { nicho, regiao, estado, cidade, type } = filters

    if (!nicho) {
      return NextResponse.json({ error: 'Nicho é obrigatório' }, { status: 400 })
    }

    const apiKey = process.env.GOOGLE_PLACES_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'API Key não configurada' }, { status: 500 })
    }

    let citiesToSearch: string[] = []

    if (type === 'cidade' && cidade) {
      citiesToSearch = [cidade]
    } else if (type === 'estado' && estado && estado !== 'todos') {
      citiesToSearch = CIDADES_POR_ESTADO[estado] || []
    } else if (type === 'regiao' && regiao && regiao !== 'todas') {
      const estados = ESTADOS_POR_REGIAO[regiao] || []
      for (const est of estados) {
        citiesToSearch.push(...(CIDADES_POR_ESTADO[est] || []))
      }
    } else {
      // Brasil inteiro - principais cidades
      const allEstados = Object.keys(CIDADES_POR_ESTADO)
      for (const est of allEstados) {
        citiesToSearch.push(...CIDADES_POR_ESTADO[est])
      }
    }

    // Remover duplicatas
    citiesToSearch = [...new Set(citiesToSearch)]

    console.log(`[v0] Buscando "${nicho}" em ${citiesToSearch.length} cidades`)

    const allPlaces: Record<string, any> = {} // Usar place_id como chave para deduplicação
    let totalSearches = 0

    // Buscar em paralelo (máximo 5 por vez)
    const batchSize = 5
    for (let i = 0; i < citiesToSearch.length; i += batchSize) {
      const batch = citiesToSearch.slice(i, i + batchSize)
      
      const searchPromises = batch.map(async (c) => {
        console.log(`[v0] Buscando em ${c}...`)
        const results = await searchPlacesByCity(nicho, c, apiKey)
        return results
      })

      const batchResults = await Promise.all(searchPromises)
      
      for (const results of batchResults) {
        for (const place of results) {
          if (!allPlaces[place.place_id]) {
            allPlaces[place.place_id] = place
          }
        }
      }

      totalSearches += batch.length
    }

    console.log(`[v0] Total de lugares únicos encontrados: ${Object.keys(allPlaces).length}`)

    // Buscar detalhes (telefone) em paralelo
    const places = Object.values(allPlaces)
    const leadsValidos: any[] = []

    const batchSize2 = 5
    for (let i = 0; i < places.length; i += batchSize2) {
      const batch = places.slice(i, i + batchSize2)
      
      const detailsPromises = batch.map(async (place: any) => {
        const details = await getPlaceDetails(place.place_id, apiKey)
        
        if (details && details.formatted_phone_number && isPhoneBrazilian(details.formatted_phone_number)) {
          return {
            user_id: user.id,
            nome_empresa: details.name,
            telefone: details.formatted_phone_number,
            cidade: details.formatted_address?.split(',').pop()?.trim() || 'Brasil',
            termo_busca: nicho,
            endereco: details.formatted_address || '',
            created_at: new Date().toISOString(),
          }
        }
        return null
      })

      const batchResults = await Promise.all(detailsPromises)
      leadsValidos.push(...batchResults.filter(lead => lead !== null))
    }

    console.log(`[v0] Leads com telefone válido: ${leadsValidos.length}`)

    if (leadsValidos.length === 0) {
      return NextResponse.json({
        success: true,
        count: 0,
        leads: [],
        message: 'Nenhuma empresa encontrada',
      })
    }

    // Salvar no banco
    const { error } = await supabase.from('leads').insert(leadsValidos)

    if (error) {
      console.error('[v0] Erro ao salvar:', error)
      return NextResponse.json({ error: 'Erro ao salvar leads' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      count: leadsValidos.length,
      leads: leadsValidos,
      message: `${leadsValidos.length} empresas encontradas`,
    })
  } catch (error) {
    console.error('[v0] Erro:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro desconhecido' },
      { status: 500 }
    )
  }
}
