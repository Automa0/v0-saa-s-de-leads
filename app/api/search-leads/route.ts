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

    // Usar GOOGLE_PLACES_API_KEY
    const rawApiKey = process.env.GOOGLE_PLACES_API_KEY
    const apiKey = rawApiKey?.trim()
    
    console.log('=== GOOGLE PLACES API DEBUG ===')
    console.log('[v0] Env var name: GOOGLE_PLACES_API_KEY')
    console.log('[v0] Raw value present:', !!rawApiKey)
    console.log('[v0] After trim present:', !!apiKey)
    console.log('[v0] Key length (raw):', rawApiKey?.length)
    console.log('[v0] Key length (trimmed):', apiKey?.length)
    console.log('[v0] First 5 chars:', apiKey?.substring(0, 5))
    console.log('[v0] Last 5 chars:', apiKey?.substring(apiKey.length - 5))
    console.log('[v0] Contains spaces:', /\s/.test(apiKey || ''))
    console.log('[v0] Full key (first 50):', apiKey?.substring(0, 50))
    
    if (!apiKey) {
      return NextResponse.json({
        success: false,
        error: 'GOOGLE_PLACES_API_KEY não está configurada',
        debug: {
          env_var_exists: !!rawApiKey,
          env_keys: Object.keys(process.env).filter(k => k.includes('GOOGLE') || k.includes('PLACES')),
        }
      }, { status: 500 })
    }

    const finalQuery = query.trim()
    console.log('[v0] Search query:', finalQuery)
    
    // Construir URL com query string
    const params = new URLSearchParams({
      query: finalQuery,
      region: 'br',
      language: 'pt-BR',
      key: apiKey,
    })
    
    const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?${params.toString()}`
    console.log('[v0] Request URL:', url.replace(apiKey, 'API_KEY_HIDDEN'))
    console.log('[v0] API Key in URL:', apiKey)

    const response = await fetch(url, { method: 'GET' })
    const data = await response.json()

    console.log('[v0] Google API Response Status:', data.status)
    console.log('[v0] Results count:', data.results?.length || 0)
    console.log('[v0] Error message:', data.error_message)
    console.log('[v0] Full response:', JSON.stringify(data).substring(0, 200))

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      console.error('=== ERRO NA API ===')
      console.error('Status:', data.status)
      console.error('Error:', data.error_message)
      
      return NextResponse.json({
        success: false,
        error: `API Error: ${data.status} - ${data.error_message}`,
        api_status: data.status,
        api_error: data.error_message,
      }, { status: 500 })
    }

    const results = data.results || []
    
    if (results.length === 0) {
      return NextResponse.json({
        success: true,
        count: 0,
        leads: [],
        message: `Nenhuma empresa encontrada (${data.status})`,
        api_status: data.status,
      })
    }

    // Filtrar apenas com telefone
    const leadsValidos = results
      .filter((place: any) => place.formatted_phone_number && isPhoneBrazilian(place.formatted_phone_number))
      .map((place: any) => ({
        user_id: user.id,
        nome_empresa: place.name,
        telefone: place.formatted_phone_number,
        cidade: place.formatted_address?.split(',').pop()?.trim() || 'Brasil',
        termo_busca: finalQuery,
        endereco: place.formatted_address || '',
        created_at: new Date().toISOString(),
      }))

    console.log('[v0] Leads with valid phone:', leadsValidos.length)

    if (leadsValidos.length === 0) {
      return NextResponse.json({
        success: true,
        count: 0,
        leads: [],
        message: 'Nenhuma empresa com telefone brasileiro encontrada',
      })
    }

    // Salvar no banco
    const { error } = await supabase.from('leads').insert(leadsValidos)
    
    if (error) {
      console.error('[v0] Error saving leads:', error)
      return NextResponse.json({
        success: false,
        error: 'Erro ao salvar leads: ' + error.message,
      }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      count: leadsValidos.length,
      leads: leadsValidos,
      message: `${leadsValidos.length} empresas encontradas`,
      next_page_token: data.next_page_token,
    })

  } catch (error) {
    console.error('[v0] Erro geral:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Erro desconhecido',
    }, { status: 500 })
  }
}
