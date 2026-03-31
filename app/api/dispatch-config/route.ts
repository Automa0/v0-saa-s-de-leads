import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// GET - Carregar configuração de disparo
export async function GET() {
  try {
    const supabase = await createClient()
    
    // Buscar a configuração mais recente
    const { data: config, error } = await supabase
      .from('dispatch_config')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('[v0] Erro ao buscar dispatch config:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ config })
  } catch (error) {
    console.error('[v0] Erro no GET dispatch-config:', error)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}

// POST - Salvar configuração de disparo
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const {
      block_size,
      delay_min,
      delay_max,
      pause_block_min,
      pause_block_max,
      stop_time,
      media_delay,
      messages,
    } = body

    // Verificar se já existe uma configuração
    const { data: existing } = await supabase
      .from('dispatch_config')
      .select('id')
      .limit(1)
      .maybeSingle()

    let result
    if (existing) {
      // Atualizar existente
      result = await supabase
        .from('dispatch_config')
        .update({
          block_size,
          delay_min,
          delay_max,
          pause_block_min,
          pause_block_max,
          stop_time,
          media_delay,
          messages,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select()
        .single()
    } else {
      // Criar nova
      result = await supabase
        .from('dispatch_config')
        .insert({
          block_size,
          delay_min,
          delay_max,
          pause_block_min,
          pause_block_max,
          stop_time,
          media_delay,
          messages,
        })
        .select()
        .single()
    }

    if (result.error) {
      console.error('[v0] Erro ao salvar dispatch config:', result.error)
      return NextResponse.json({ error: result.error.message }, { status: 500 })
    }

    console.log('[v0] Dispatch config salva:', result.data)
    return NextResponse.json({ success: true, config: result.data })
  } catch (error) {
    console.error('[v0] Erro no POST dispatch-config:', error)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
