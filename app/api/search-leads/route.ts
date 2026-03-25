import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// Lista de termos a filtrar (remover resultados indesejados)
const FILTER_TERMS = [
  'whatsapp',
  'suporte',
  'central de ajuda',
  'como falar',
  'contato whatsapp',
  'faq',
  'ajuda',
  'tutorial',
  'termo',
  'política',
  'privacidade',
]

function isPhoneBrazilian(phone: string): boolean {
  if (!phone) return false
  const numero = phone.replace(/\D/g, '')
  return numero.startsWith('55') || (numero.length >= 10 && numero.length <= 11)
}

function shouldFilterResult(title: string, snippet: string): boolean {
  const fullText = (title + ' ' + snippet).toLowerCase()
  return FILTER_TERMS.some((term) => fullText.includes(term))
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

    // Montar query no formato solicitado: "{busca} Brasil telefone empresa"
    const searchQuery = `${query.trim()} Brasil telefone empresa`
    console.log('[v0] Query de busca:', searchQuery)

    let allResults = []
    let page = 1
    let hasMore = true
    const maxPages = 20
    const maxResults = 200

    while (hasMore && page <= maxPages) {
      console.log('[v0] Buscando página:', page)

      if (allResults.length >= maxResults) {
        console.log('[v0] Limite máximo de resultados atingido:', allResults.length)
        break
      }

      try {
        // Usar endpoint /search (Web Search) em vez de /maps para melhor cobertura
        const searchResponse = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            q: searchQuery,
            gl: 'br',
            hl: 'pt',
            num: 100,
            page: page,
          }),
        })

        console.log('[v0] Status resposta Serper:', searchResponse.status)

        if (!searchResponse.ok) {
          console.error('[v0] Erro Serper página', page, ':', searchResponse.status)
          hasMore = false
          break
        }

        const contentType = searchResponse.headers.get('content-type')
        if (!contentType?.includes('application/json')) {
          console.error('[v0] Resposta não é JSON. Content-Type:', contentType)
          hasMore = false
          break
        }

        const searchData = await searchResponse.json()
        const results = searchData.organic || []

        console.log('[v0] Resultados página', page, ':', results.length)

        if (results.length === 0) {
          hasMore = false
        } else {
          allResults.push(...results)
          page++
        }
      } catch (fetchError) {
        console.error('[v0] Erro ao buscar página', page, ':', fetchError)
        hasMore = false
        break
      }
    }

    console.log('[v0] Total de resultados brutos:', allResults.length)

    // Filtrar resultados indesejados
    const resultsFilterados = allResults.filter((result: any) => {
      if (!result.title?.trim()) return false
      if (shouldFilterResult(result.title, result.snippet || '')) return false
      return true
    })

    console.log('[v0] Resultados após filtro:', resultsFilterados.length)

    if (resultsFilterados.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa encontrada',
        count: 0,
        leads: [],
      })
    }

    // Extrair telefone do snippet se disponível
    function extrairTelefone(texto: string): string | null {
      if (!texto) return null
      const patterns = [
        /(\(?\d{2}\)?\s?\d{4,5}-?\d{4})/,
        /(\+55\s?)?(\d{2})\s?\d{4,5}-?\d{4}/,
        /(\d{10,11})/,
      ]
      for (const pattern of patterns) {
        const match = texto.match(pattern)
        if (match) {
          const numero = match[0].replace(/\D/g, '')
          if (isPhoneBrazilian(numero)) {
            return match[0]
          }
        }
      }
      return null
    }

    const comContato: any[] = []
    const semContato: any[] = []

    resultsFilterados.forEach((result: any) => {
      const telefone = extrairTelefone(result.snippet || '')
      if (telefone && isPhoneBrazilian(telefone)) {
        comContato.push({
          ...result,
          telefone: telefone,
        })
      } else {
        semContato.push({
          ...result,
          telefone: null,
        })
      }
    })

    console.log('[v0] Com contato:', comContato.length, '| Sem contato:', semContato.length)

    // Priorizar resultados com contato
    const todosResultados = [...comContato, ...semContato]

    const leads = todosResultados.map((result: any) => ({
      user_id: user.id,
      nome_empresa: result.title,
      telefone: result.telefone || 'Não informado',
      cidade: 'Brasil',
      termo_busca: query.trim(),
      endereco: result.snippet || result.description || '',
      created_at: new Date().toISOString(),
    }))

    if (leads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa encontrada',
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
      leads: leads,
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

