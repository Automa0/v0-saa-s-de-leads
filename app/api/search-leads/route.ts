import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

function isPhoneBrazilian(phone: string): boolean {
  if (!phone) return false
  const numero = phone.replace(/\D/g, '')
  return numero.startsWith('55') || (numero.length >= 10 && numero.length <= 11)
}

export async function POST(request: NextRequest) {
  try {
    const { query, pageToken } = await request.json()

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

    // Usar SERPER_API_KEY (que está funcionando)
    const apiKey = process.env.SERPER_API_KEY?.trim()
    
    if (!apiKey) {
      return NextResponse.json({
        success: false,
        error: 'SERPER_API_KEY não está configurada. Configure em Settings > Vars',
      }, { status: 500 })
    }

    console.log('[v0] Usando Serper API')
    console.log('[v0] Query:', query.trim())

    // Buscar via Serper Maps API
    const searchQuery = `${query.trim()} Brasil`
    
    const page = pageToken ? parseInt(pageToken) : 1
    
    const mapsResponse = await fetch('https://google.serper.dev/maps', {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: searchQuery,
        gl: 'br',
        hl: 'pt-br',
        page: page,
      }),
    })

    console.log('[v0] Serper Status:', mapsResponse.status)

    if (!mapsResponse.ok) {
      const errorText = await mapsResponse.text()
      console.error('[v0] Erro Serper:', errorText)
      return NextResponse.json({
        success: false,
        error: `Erro na API Serper: ${mapsResponse.status}`,
        details: errorText,
      }, { status: 500 })
    }

    const mapsData = await mapsResponse.json()
    const places = mapsData.places || []

    console.log('[v0] Resultados encontrados:', places.length)

    if (places.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa encontrada',
        count: 0,
        leads: [],
        next_page_token: null,
      })
    }

    // Filtrar apenas empresas com telefone brasileiro válido
    const leadsValidos = places.filter((place: any) => {
      if (!place.title?.trim()) return false
      if (!place.phoneNumber?.trim()) return false
      return isPhoneBrazilian(place.phoneNumber)
    })

    console.log('[v0] Leads com telefone válido:', leadsValidos.length)

    if (leadsValidos.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Nenhuma empresa com telefone brasileiro encontrada',
        count: 0,
        leads: [],
        next_page_token: places.length > 0 ? String(page + 1) : null,
      })
    }

    // Preparar leads para banco de dados
    const leads = leadsValidos.map((place: any) => ({
      user_id: user.id,
      nome_empresa: place.title,
      telefone: place.phoneNumber,
      cidade: place.address || 'Brasil',
      termo_busca: query.trim(),
      endereco: place.address || '',
      created_at: new Date().toISOString(),
    }))

    // Salvar no banco
    const { error } = await supabase.from('leads').insert(leads)

    if (error) {
      console.error('[v0] Erro ao salvar leads:', error)
      if (!error.message.includes('duplicate')) {
        throw error
      }
    }

    console.log('[v0] Leads salvos:', leads.length)

    return NextResponse.json({
      success: true,
      message: `${leads.length} empresas encontradas`,
      count: leads.length,
      leads: leads,
      total: leads.length,
      next_page_token: places.length >= 10 ? String(page + 1) : null,
    })
  } catch (error) {
    console.error('[v0] Erro na busca:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Erro ao buscar leads',
    }, { status: 500 })
  }
}
