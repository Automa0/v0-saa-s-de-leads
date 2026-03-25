import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

const BLACKLIST = [
  'suporte',
  'support',
  'central de ajuda',
  'help',
  'tutorial',
  'como usar',
  'faq',
  'api',
  'facebook',
  'meta',
  'reclame aqui',
  'política de privacidade',
  'termos de serviço',
  'privacidade',
]

const PHONE_REGEX = /(\(?\d{2}\)?\s?\d{4,5}-?\d{4})/

function extrairTelefone(texto: string): string | null {
  if (!texto) return null
  const patterns = [
    /(\(?\d{2}\)?\s?\d{4,5}-?\d{4})/, 
    /(\+55\s?)?(\d{2})\s?\d{4,5}-?\d{4}/, 
  ]

  for (const pattern of patterns) {
    const match = texto.match(pattern)
    if (match) {
      return match[1] || match[0]
    }
  }
  return null
}

function filtrarResultados(resultados: any[]): any[] {
  return resultados.filter((item) => {
    const texto = ((item.title || '') + ' ' + (item.snippet || '')).toLowerCase()
    return !BLACKLIST.some((palavra) => texto.includes(palavra))
  })
}

function separarLeads(resultados: any[]): { comWhatsApp: any[]; semWhatsApp: any[] } {
  const comWhatsApp = []
  const semWhatsApp = []

  resultados.forEach((item: any) => {
    const texto = ((item.title || '') + ' ' + (item.snippet || '')).toLowerCase()
    const temLink = item.link || ''

    // Priorizar Instagram
    if (temLink.includes('instagram.com')) {
      comWhatsApp.push(item)
    } else if (
      texto.includes('whatsapp') ||
      texto.includes('wa.me') ||
      texto.includes('telefone') ||
      PHONE_REGEX.test(texto)
    ) {
      comWhatsApp.push(item)
    } else {
      semWhatsApp.push(item)
    }
  })

  return { comWhatsApp, semWhatsApp }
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

    // Query inteligente sem limitar nicho
    const searchQuery = `${query.trim()} contato OR telefone OR whatsapp -suporte -help -ajuda -tutorial -como -api -faq`

    console.log('[v0] Buscando na Serper API:', searchQuery)

    const serperResponse = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: searchQuery,
        gl: 'br',
        hl: 'pt',
        num: 50, // Buscar até 50 resultados
      }),
    })

    if (!serperResponse.ok) {
      console.error('[v0] Erro Serper:', serperResponse.status)
      throw new Error(`Serper API error: ${serperResponse.statusText}`)
    }

    const serperData = await serperResponse.json()
    let resultados = serperData.organic || []

    console.log('[v0] Resultados brutos:', resultados.length)

    // Aplicar filtro de lixo
    resultados = filtrarResultados(resultados)
    console.log('[v0] Resultados após filtro:', resultados.length)

    if (resultados.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhum resultado encontrado',
        count: 0,
        leads: [],
      })
    }

    // Separar leads com e sem WhatsApp/contato
    const { comWhatsApp, semWhatsApp } = separarLeads(resultados)

    // Criar leads da API (priorizar comWhatsApp, depois semWhatsApp)
    const todosResultados = [...comWhatsApp, ...semWhatsApp]

    const leads = todosResultados.slice(0, 50).map((result: any) => {
      const telefone = extrairTelefone(result.snippet)
      return {
        user_id: user.id,
        nome_empresa: result.title || 'Lead',
        telefone: telefone || 'Não informado',
        cidade: 'Brasil',
        termo_busca: query.trim(),
        endereco: result.snippet || '',
        created_at: new Date().toISOString(),
      }
    })

    if (leads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhum lead válido encontrado',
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
      message: `${leads.length} leads encontrados e salvos`,
      count: leads.length,
      leads: leads.slice(0, 10), // Retornar primeiros 10 para exibição inicial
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

