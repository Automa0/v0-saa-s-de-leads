import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Verificar autenticacao
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 })
    }

    const body = await req.json()
    
    const {
      user_id,
      tipo_ia,
      prompt_personalizado,
      palavras_proibidas = [],
      ativo = true,
      delay_min = 1,
      delay_max = 5,
    } = body

    // Validar que o usuario so pode atualizar sua propria config
    if (user_id !== user.id) {
      return NextResponse.json({ error: 'Nao autorizado' }, { status: 403 })
    }

    // Validar dados
    if (!tipo_ia || !prompt_personalizado) {
      return NextResponse.json(
        { error: 'Modelo de IA e instrucao sao obrigatorios' },
        { status: 400 }
      )
    }

    // Verificar se ja existe config
    const { data: existingConfig } = await supabase
      .from('ai_config')
      .select('id')
      .eq('user_id', user_id)
      .single()

    let result

    if (existingConfig) {
      // Atualizar configuracao existente
      result = await supabase
        .from('ai_config')
        .update({
          tipo_ia,
          prompt_personalizado,
          palavras_proibidas,
          ativo,
          delay_min,
          delay_max,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user_id)
        .select()
        .single()
    } else {
      // Criar nova configuracao
      result = await supabase
        .from('ai_config')
        .insert({
          user_id,
          tipo_ia,
          prompt_personalizado,
          palavras_proibidas,
          ativo,
          delay_min,
          delay_max,
        })
        .select()
        .single()
    }

    if (result.error) {
      console.error('[v0] Erro ao salvar config:', result.error)
      return NextResponse.json(
        { error: 'Erro ao salvar configuracoes' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      config: result.data,
    })
  } catch (error) {
    console.error('[v0] Erro na rota de config:', error)
    return NextResponse.json(
      { error: 'Erro ao processar requisicao' },
      { status: 500 }
    )
  }
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()
    
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 })
    }

    const { data: config, error } = await supabase
      .from('ai_config')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (error && error.code !== 'PGRST116') {
      console.error('[v0] Erro ao buscar config:', error)
      return NextResponse.json(
        { error: 'Erro ao buscar configuracoes' },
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
      { error: 'Erro ao processar requisicao' },
      { status: 500 }
    )
  }
}
