import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// API de busca de leads via Google Maps
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const query = body?.query

    if (!query || !query.trim()) {
      return NextResponse.json({ error: 'Query é obrigatória' }, { status: 400 })
    }

    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const apiKey = process.env.SERPER_API_KEY
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Chave da API Serper não configurada.' },
        { status: 500 }
      )
    }

    const searchQuery = query.trim()

    // Buscar no Google Maps via Serper
    const response = await fetch('https://google.serper.dev/maps', {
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

    if (!response.ok) {
      return NextResponse.json({
        success: false,
        error: 'Erro ao buscar empresas',
        count: 0,
      })
    }

    const data = await response.json()
    const places = data.places || []

    if (places.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa encontrada',
        count: 0,
      })
    }

    // Criar leads
    const leads = places.map((place: any) => ({
      user_id: user.id,
      nome_empresa: place.title || 'Empresa',
      telefone: place.phoneNumber || 'Não informado',
      cidade: 'Brasil',
      termo_busca: searchQuery,
      endereco: place.address || '',
      created_at: new Date().toISOString(),
    }))

    // Salvar no Supabase
    const { error: insertError } = await supabase.from('leads').insert(leads)

    if (insertError) {
      return NextResponse.json({
        success: false,
        error: 'Erro ao salvar leads',
        count: 0,
      })
    }

    const comContato = leads.filter((l: any) => l.telefone !== 'Não informado').length
    const semContato = leads.length - comContato

    return NextResponse.json({
      success: true,
      message: `${leads.length} empresas encontradas`,
      count: leads.length,
      stats: { comContato, semContato },
    })

  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Erro interno do servidor',
      count: 0,
    }, { status: 500 })
  }
}
