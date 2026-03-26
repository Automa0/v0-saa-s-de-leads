import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Verificar autenticação
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const body = await req.json()
    
    const {
      user_id,
      ai_model,
      system_prompt,
      forbidden_words = [],
      humanized_delay = true,
      delay_min = 1,
      delay_max = 5,
    } = body

    // Validar que o usuário só pode atualizar sua própria config
    if (user_id !== user.id) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 403 })
    }

    // Validar dados
    if (!ai_model || !system_prompt) {
      return NextResponse.json(
        { error: 'Modelo de IA e instrução são obrigatórios' },
        { status: 400 }
      )
    }

    // Verificar se já existe config
    const { data: existingConfig } = await supabase
      .from('ai_config')
      .select('id')
      .eq('user_id', user_id)
      .single()

    let result

    if (existingConfig) {
      // Atualizar configuração existente
      result = await supabase
        .from('ai_config')
        .update({
          ai_model,
          system_prompt,
          forbidden_words,
          humanized_delay,
          delay_min,
          delay_max,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user_id)
        .select()
        .single()
    } else {
      // Criar nova configuração
      result = await supabase
        .from('ai_config')
        .insert({
          user_id,
          ai_model,
          system_prompt,
          forbidden_words,
          humanized_delay,
          delay_min,
          delay_max,
        })
        .select()
        .single()
    }

    if (result.error) {
      console.error('[v0] Erro ao salvar config:', result.error)
      return NextResponse.json(
        { error: 'Erro ao salvar configurações' },
        { status: 500 }
      )
    }

    console.log('[v0] Configurações de IA salvas:', result.data)

    return NextResponse.json({
      success: true,
      config: result.data,
    })
  } catch (error) {
    console.error('[v0] Erro na rota de config:', error)
    return NextResponse.json(
      { error: 'Erro ao processar requisição' },
      { status: 500 }
    )
  }
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()
    
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })
    }

    const { data: config, error } = await supabase
      .from('ai_config')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (error && error.code !== 'PGRST116') {
      // PGRST116 = nenhuma linha encontrada (é ok)
      console.error('[v0] Erro ao buscar config:', error)
      return NextResponse.json(
        { error: 'Erro ao buscar configurações' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      config: config || null,
    })
  } catch (error) {
    console.error('[v0] Erro na rota GET de config:', error)
    return NextResponse.json(
      { error: 'Erro ao processar requisição' },
      { status: 500 }
    )
  }
}
