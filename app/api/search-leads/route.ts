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
    
    console.log('[v0] Results array length:', results.length)
    console.log('[v0] First result sample:', JSON.stringify(results[0], null, 2))
    
    if (results.length === 0) {
      return NextResponse.json({
        success: true,
        count: 0,
        leads: [],
        message: `Nenhuma empresa encontrada (${data.status})`,
        api_status: data.status,
      })
    }

    // IMPORTANTE: Text Search NÃO retorna telefone!
    // Precisamos chamar Place Details API para cada resultado
    console.log('[v0] Buscando detalhes de', results.length, 'lugares...')
    
    const leadsValidos: any[] = []
    
    // Buscar detalhes em paralelo (máximo 5 por vez para não sobrecarregar)
    const batchSize = 5
    for (let i = 0; i < results.length; i += batchSize) {
      const batch = results.slice(i, i + batchSize)
      
      const detailsPromises = batch.map(async (place: any) => {
        try {
          const detailsParams = new URLSearchParams({
            place_id: place.place_id,
            fields: 'name,formatted_phone_number,formatted_address',
            language: 'pt-BR',
            key: apiKey,
          })
          
          const detailsUrl = `https://maps.googleapis.com/maps/api/place/details/json?${detailsParams.toString()}`
          const detailsRes = await fetch(detailsUrl, { method: 'GET' })
          const detailsData = await detailsRes.json()
          
          if (detailsData.status === 'OK' && detailsData.result) {
            const detail = detailsData.result
            console.log('[v0] Detail for', detail.name, '- Phone:', detail.formatted_phone_number || 'N/A')
            
            if (detail.formatted_phone_number && isPhoneBrazilian(detail.formatted_phone_number)) {
              return {
                user_id: user.id,
                nome_empresa: detail.name,
                telefone: detail.formatted_phone_number,
                cidade: detail.formatted_address?.split(',').pop()?.trim() || 'Brasil',
                termo_busca: finalQuery,
                endereco: detail.formatted_address || '',
                created_at: new Date().toISOString(),
              }
            }
          }
          return null
        } catch (err) {
          console.error('[v0] Error fetching details for', place.name, err)
          return null
        }
      })
      
      const batchResults = await Promise.all(detailsPromises)
      leadsValidos.push(...batchResults.filter(lead => lead !== null))
    }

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
