import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { type, city } = await request.json()
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verificar se a chave da API está configurada
    const apiKey = process.env.SERPER_API_KEY
    if (!apiKey) {
      console.error('[v0] SERPER_API_KEY não está configurada')
      return NextResponse.json(
        { error: 'Chave da API Serper não configurada. Entre em contato com o suporte.' },
        { status: 500 }
      )
    }

    // Construir a query para Serper API
    const searchQuery = `${type} ${city}`

    console.log('[v0] Buscando na Serper API:', searchQuery)

    // Chamar Serper API para encontrar empresas
    const serperResponse = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: searchQuery,
        num: 10,
        type: 'search',
      }),
    })

    if (!serperResponse.ok) {
      console.error('[v0] Erro Serper:', serperResponse.status, serperResponse.statusText)
      const errorText = await serperResponse.text()
      console.error('[v0] Error details:', errorText)
      throw new Error(`Serper API error: ${serperResponse.statusText}`)
    }

    const serperData = await serperResponse.json()

    console.log('[v0] Resultados Serper:', serperData.organic?.length || 0, 'resultados')

    // Extrair e processar resultados
    if (!serperData.organic || serperData.organic.length === 0) {
      return NextResponse.json({ success: true, message: 'Nenhum resultado encontrado' })
    }

    // Criar leads a partir dos resultados de busca
    const leads = serperData.organic
      .slice(0, 10)
      .map((result: any, index: number) => ({
        user_id: user.id,
        nome_empresa: result.title || `Empresa ${index + 1}`,
        telefone: extrairTelefone(result.snippet) || 'Não informado',
        cidade: city,
        termo_busca: type,
        endereco: result.snippet || '',
        created_at: new Date().toISOString(),
      }))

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
      message: `${leads.length} leads encontrados e salvos`,
      count: leads.length,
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

// Função auxiliar para extrair telefone de um texto
function extrairTelefone(texto: string): string | null {
  if (!texto) return null
  // Padrões de telefone brasileiro
  const patterns = [
    /\(?(\d{2})\)?\s?9?\d{4}-?\d{4}/, // (11) 98765-4321 ou (11) 8765-4321
    /(\+55\s?)?(\d{2})\s?9?\d{4}-?\d{4}/, // +55 11 98765-4321
    /\d{2}\s9\d{3}-\d{4}/, // 11 98765-4321
  ]

  for (const pattern of patterns) {
    const match = texto.match(pattern)
    if (match) {
      return match[0]
    }
  }

  return null
}

