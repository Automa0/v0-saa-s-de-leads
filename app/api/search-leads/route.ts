import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

function isPhoneBrazilian(phone: string): boolean {
  if (!phone) return false
  const numero = phone.replace(/\D/g, '')
  return numero.startsWith('55') || (numero.length >= 10 && numero.length <= 11)
}

// Mapear palavras-chave do usuário para categorias do Google Maps
function obterCategoriasRelacionadas(query: string): string[] {
  const queryLower = query.toLowerCase()
  
  // Mapeamento de intenções para categorias do Google Maps
  const mapeamentos: { [key: string]: string[] } = {
    // Eletrônica e Tecnologia
    'celular|telefone|smartphone|iphone|android|reparo|conserto|assistência técnica|tech|eletrônico':
      ['electronics repair', 'computer repair', 'phone repair', 'electronics', 'computer store', 'phone store'],
    
    // Loja de Roupas
    'roupa|vestuário|moda|loja de roupas|jeans|camiseta|calça|saia|blusa':
      ['clothing store', 'fashion store', 'apparel', 'textile', 'garment'],
    
    // Restaurante
    'restaurante|comida|refeição|pizza|hambúrguer|sushi|bar|lanchonete|café':
      ['restaurant', 'cafe', 'bar', 'food', 'pizza', 'burger'],
    
    // Cabeleireiro
    'cabelo|cabeleir|salon|haircut|barber|corte':
      ['hair salon', 'barber shop', 'beauty salon'],
    
    // Farmácia
    'farmáci|medicamento|remédio|droga|botica':
      ['pharmacy', 'drugstore'],
    
    // Supermercado
    'supermerc|merceari|alimento|grocer':
      ['supermarket', 'grocery store', 'market'],
    
    // Academia
    'academia|ginásio|musculação|pilates|fitness|gym|personal|treino':
      ['gym', 'fitness center', 'health club', 'personal trainer'],
    
    // Padaria
    'padari|pão|bolo|doce|confeitari|pastel':
      ['bakery', 'bread store', 'pastry shop'],
    
    // Mercado de Beleza
    'beleza|cosmétic|maquiagem|nail|manicur|pedicur|tratament|spa':
      ['beauty supply', 'cosmetics', 'spa', 'nail salon'],
    
    // Mecânica
    'carro|mecânic|automovel|carro|moto|manutenção|reparo de carro':
      ['car repair', 'auto repair', 'mechanic', 'auto body shop'],
  }
  
  for (const [keywords, categories] of Object.entries(mapeamentos)) {
    const keywordArray = keywords.split('|')
    if (keywordArray.some(kw => queryLower.includes(kw))) {
      return categories
    }
  }
  
  // Se não encontrar mapeamento específico, retornar array vazio para aceitar qualquer categoria
  return []
}

// Traduzir termos em português para inglês para melhorar busca
function traduzirParaIngles(query: string): string {
  const traducoes: { [key: string]: string } = {
    'assistência técnica': 'technical support',
    'conserto': 'repair',
    'reparo': 'repair',
    'celular': 'cell phone',
    'telefone': 'phone',
    'roupa': 'clothing',
    'vestuário': 'apparel',
    'moda': 'fashion',
    'restaurante': 'restaurant',
    'comida': 'food',
    'pizza': 'pizza',
    'hambúrguer': 'burger',
    'sushi': 'sushi',
    'lanchonete': 'snack bar',
    'café': 'cafe',
    'cabelo': 'hair',
    'cabeleir': 'barber',
    'cabeleira': 'salon',
    'farmáci': 'pharmacy',
    'medicamento': 'medicine',
    'remédio': 'medicine',
    'supermerc': 'supermarket',
    'alimento': 'food',
    'academia': 'gym',
    'ginásio': 'gym',
    'fitness': 'fitness',
    'padari': 'bakery',
    'pão': 'bread',
    'bolo': 'cake',
    'beleza': 'beauty',
    'cosmétic': 'cosmetics',
    'maquiagem': 'makeup',
    'mecânic': 'mechanic',
    'carro': 'car',
    'automovel': 'car',
    'moto': 'motorcycle',
  }
  
  let queryTraduzida = query.toLowerCase()
  
  // Substituir termos em português por inglês
  for (const [pt, en] of Object.entries(traducoes)) {
    queryTraduzida = queryTraduzida.replace(new RegExp(pt, 'gi'), en)
  }
  
  return queryTraduzida
}

// Fuzzy matching: verificar se palavras relacionadas estão presentes
function temPalavrasRelacionadas(textoCompleto: string, palavrasChave: string[]): boolean {
  const textoBusca = textoCompleto.toLowerCase()
  
  // Palavras-chave base para cada categoria
  const gruposPalavras: { [key: string]: string[] } = {
    repair: ['repair', 'conserto', 'reparo', 'manutenção', 'assistência', 'técnico'],
    phone: ['phone', 'celular', 'móvel', 'smartphone', 'iphone', 'android'],
    electronics: ['electronics', 'eletrônico', 'eletrônica', 'tech', 'tecnologia'],
    clothing: ['clothing', 'fashion', 'roupa', 'vestuário', 'loja', 'modas'],
    restaurant: ['restaurant', 'restaurante', 'food', 'comida', 'refeição', 'comer'],
    cafe: ['cafe', 'café', 'coffee', 'bebidas'],
    bar: ['bar', 'bebidas', 'drinks', 'lanchonete'],
    hair: ['hair', 'salon', 'cabelo', 'cabeleir', 'corte', 'cabelereiro'],
    pharmacy: ['pharmacy', 'farmáci', 'medicamento', 'remédio'],
    supermarket: ['supermarket', 'market', 'mercearia', 'alimentos', 'grocer'],
    gym: ['gym', 'fitness', 'academia', 'musculação', 'personal'],
    bakery: ['bakery', 'padaria', 'pão', 'bolo', 'doce'],
    beauty: ['beauty', 'spa', 'beleza', 'cosméti', 'manicur'],
    mechanic: ['mechanic', 'mechânica', 'car', 'auto', 'carro', 'moto'],
  }
  
  // Se houver palavras-chave específicas, verificar se alguma está presente
  if (palavrasChave.length > 0) {
    // Verificar cada palavra-chave
    for (const keyword of palavrasChave) {
      // Verificar correspondência exata
      if (textoBusca.includes(keyword.toLowerCase())) {
        return true
      }
      
      // Verificar palavras relacionadas
      for (const [grupo, palavras] of Object.entries(gruposPalavras)) {
        if (palavras.some(p => keyword.toLowerCase().includes(p) || p.includes(keyword.toLowerCase()))) {
          if (palavras.some(p => textoBusca.includes(p))) {
            return true
          }
        }
      }
    }
  }
  
  // Fallback: se não houver categorias específicas mapeadas, aceitar
  return true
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

    // Montar query: traduzir para inglês + adicionar "Brasil"
    const queryTraduzida = traduzirParaIngles(query.trim())
    const searchQuery = `${queryTraduzida} Brazil`
    console.log('[v0] Query original:', query.trim())
    console.log('[v0] Query traduzida:', queryTraduzida)
    console.log('[v0] Query de busca final:', searchQuery)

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

    // Obter categorias relacionadas à query do usuário
    const categoriasRelacionadas = obterCategoriasRelacionadas(query)
    console.log('[v0] Categorias mapeadas:', categoriasRelacionadas)

    // FILTRO FLEXÍVEL: name + phone + categoria (com fallback)
    const leadsValidos = allPlaces
      .filter((place: any) => {
        // Deve ter nome
        if (!place.title?.trim()) {
          return false
        }
        
        // Deve ter telefone
        if (!place.phoneNumber?.trim()) {
          return false
        }
        
        // Telefone deve ser válido (brasileiro)
        if (!isPhoneBrazilian(place.phoneNumber)) {
          return false
        }
        
        // IMPORTANTE: Verificar categoria com fuzzy matching
        // Se a empresa tem tipo/categoria compatível, aceitar
        const types = place.type?.toLowerCase() || ''
        const placeCategories = (place.types || [])
          .map((t: string) => t.toLowerCase())
          .join(' ')
        const textoCompleto = `${types} ${placeCategories} ${place.title.toLowerCase()}`
        
        // Se houver categorias mapeadas, usar fuzzy match
        if (categoriasRelacionadas.length > 0) {
          if (temPalavrasRelacionadas(textoCompleto, categoriasRelacionadas)) {
            console.log('[v0] Aceito (categoria compatível):', place.title)
            return true
          }
        }
        
        // FALLBACK: Se não há categorias mapeadas OU não encontrou match
        // aceitar se tiver nome + telefone válido (melhor trazer resultados do que retornar vazio)
        console.log('[v0] Aceito (fallback name+phone):', place.title)
        return true
      })
      .map((place: any) => ({
        title: place.title,
        phoneNumber: place.phoneNumber,
        address: place.address || '',
      }))

    console.log('[v0] Leads válidos (após filtro flexível):', leadsValidos.length)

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

