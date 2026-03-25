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
    const apiKey = process.env.GOOGLE_PLACES_API_KEY
    if (!apiKey) {
      console.error('[v0] GOOGLE_PLACES_API_KEY não está configurada')
      return NextResponse.json(
        { error: 'Chave da API do Google não configurada. Entre em contato com o suporte.' },
        { status: 500 }
      )
    }

    // Construir a query para Google Places API
    const searchQuery = `${type} em ${city}`

    console.log('[v0] Buscando na Google Places API:', searchQuery)
    console.log('[v0] API Key presente:', apiKey.substring(0, 10) + '...')

    // Chamar Google Places API
    const placesResponse = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.displayName,places.formattedAddress,places.internationalPhoneNumber,places.id',
      },
      body: JSON.stringify({
        textQuery: searchQuery,
        maxResultCount: 10,
      }),
    })

    if (!placesResponse.ok) {
      console.error('[v0] Erro Google Places:', placesResponse.status, placesResponse.statusText)
      const errorText = await placesResponse.text()
      console.error('[v0] Error details:', errorText)
      throw new Error(`Google Places API error: ${placesResponse.statusText}`)
    }

    const placesData = await placesResponse.json()

    console.log('[v0] Resultados Google Places:', placesData)

    // Extrair e processar resultados
    if (!placesData.places || placesData.places.length === 0) {
      return NextResponse.json({ success: true, message: 'Nenhum resultado encontrado' })
    }

    // Salvar cada resultado como um lead
    const leads = placesData.places.map((place: any) => ({
      user_id: user.id,
      nome_empresa: place.displayName?.text || 'N/A',
      telefone: place.internationalPhoneNumber || 'N/A',
      cidade: city,
      termo_busca: type,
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

