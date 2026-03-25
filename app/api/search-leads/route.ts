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

    // Mock data for demonstration
    // In production, you'd connect to a real leads database
    const mockLeads = [
      {
        nome_empresa: `${type} Premium - ${city}`,
        telefone: '11999999999',
        cidade: city,
        termo_busca: type,
      },
      {
        nome_empresa: `${type} Express - ${city}`,
        telefone: '11988888888',
        cidade: city,
        termo_busca: type,
      },
      {
        nome_empresa: `${type} Elite - ${city}`,
        telefone: '11977777777',
        cidade: city,
        termo_busca: type,
      },
    ]

    // Insert leads into Supabase
    const leadsToInsert = mockLeads.map((lead) => ({
      ...lead,
      user_id: user.id,
    }))

    const { error } = await supabase.from('leads').insert(leadsToInsert)

    if (error) {
      console.error('Error inserting leads:', error)
      return NextResponse.json({ error: 'Failed to insert leads' }, { status: 500 })
    }

    return NextResponse.json({ success: true, count: leadsToInsert.length })
  } catch (error) {
    console.error('Error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
