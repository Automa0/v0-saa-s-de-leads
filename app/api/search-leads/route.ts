import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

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

    // Verificar se a chave da API está configurada
    const apiKey = process.env.SERPER_API_KEY
    if (!apiKey) {
      console.error('[v0] SERPER_API_KEY não está configurada')
      return NextResponse.json(
        { error: 'Chave da API Serper não configurada. Entre em contato com o suporte.' },
        { status: 500 }
      )
    }

    // Construir a query para Serper API com WhatsApp
    const searchQuery = `${query.trim()} whatsapp`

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
        gl: 'br',
        hl: 'pt',
        num: 20,
      }),
    })

    if (!serperResponse.ok) {
      console.error('[v0] Erro Serper:', serperResponse.status, serperResponse.statusText)
      const errorText = await serperResponse.text()
      console.error('[v0] Error details:', errorText)
      throw new Error(`Serper API error: ${serperResponse.statusText}`)
    }

    const serperData = await serperResponse.json()
    const resultados = serperData.organic || []

    console.log('[v0] Resultados Serper:', resultados.length, 'resultados')

    // Extrair e processar resultados
    if (resultados.length === 0) {
      return NextResponse.json({ 
        success: true, 
        message: 'Nenhum resultado encontrado',
        count: 0 
      })
    }

    // Separar leads com e sem WhatsApp
    const comWhatsApp = []
    const semWhatsApp = []

    resultados.forEach((item: any) => {
      const texto = ((item.title || '') + ' ' + (item.snippet || '')).toLowerCase()

      if (
        texto.includes('whatsapp') ||
        texto.includes('wa.me') ||
        texto.includes('telefone') ||
        texto.includes('contato') ||
        texto.match(/\(?\d{2}\)?\s?\d{4,5}-?\d{4}/)
      ) {
        comWhatsApp.push(item)
      } else {
        semWhatsApp.push(item)
      }
    })

    // Criar leads a partir dos resultados
    const criarLeads = (items: any[], temWhatsApp: boolean) => {
      return items.slice(0, 10).map((result: any, index: number) => {
        const telefone = extrairTelefone(result.snippet)
        return {
          user_id: user.id,
          nome_empresa: result.title || `Empresa ${index + 1}`,
          telefone: telefone || 'Não informado',
          cidade: 'Brasil',
          termo_busca: query.trim(),
          endereco: result.snippet || '',
          created_at: new Date().toISOString(),
        }
      })
    }

    const leads = [...criarLeads(comWhatsApp, true), ...criarLeads(semWhatsApp, false)]

    if (leads.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhum lead válido encontrado',
        count: 0,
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
      stats: {
        comWhatsApp: comWhatsApp.length,
        semWhatsApp: semWhatsApp.length,
      }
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
    /(\(?\d{2}\)?\s?\d{4,5}-?\d{4})/, // (11) 98765-4321 ou (11) 8765-4321
    /(\+55\s?)?(\d{2})\s?\d{4,5}-?\d{4}/, // +55 11 98765-4321
  ]

  for (const pattern of patterns) {
    const match = texto.match(pattern)
    if (match) {
      return match[1] || match[0]
    }
  }

  return null
}

