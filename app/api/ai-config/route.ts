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
      prompt_personalizado,
      delay_min = 2,
      delay_max = 5,
      tipo_ia = 'openai',
      contexto_url = '',
      palavras_proibidas = [],
      ativo = true,
    } = body

    // Validar dados
    if (!prompt_personalizado) {
      return NextResponse.json(
        { error: 'Prompt personalizado e obrigatorio' },
        { status: 400 }
      )
    }

    // Verificar se ja existe config para este usuario
    const { data: existingConfigs } = await supabase
      .from('ai_config')
      .select('id')
      .eq('user_id', user.id)
      .limit(1)

    const existingConfig = existingConfigs?.[0]

    let result

    if (existingConfig) {
      // Atualizar configuracao existente
      result = await supabase
        .from('ai_config')
        .update({
          prompt_personalizado,
          delay_min,
          delay_max,
          tipo_ia,
          contexto_url,
          palavras_proibidas,
          ativo,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingConfig.id)
        .eq('user_id', user.id)
        .select()
    } else {
      // Criar nova configuracao
      result = await supabase
        .from('ai_config')
        .insert({
          user_id: user.id,
          prompt_personalizado,
          delay_min,
          delay_max,
          tipo_ia,
          contexto_url,
          palavras_proibidas,
          ativo,
        })
        .select()
    }

    if (result.error) {
      console.error('[v0] Erro ao salvar ai_config:', result.error)
      return NextResponse.json(
        { error: 'Erro ao salvar configuracoes' },
        { status: 500 }
      )
    }

    console.log('[v0] ai_config salva para user:', user.id)

    return NextResponse.json({
      success: true,
      config: result.data?.[0] || result.data,
    })
  } catch (error) {
    console.error('[v0] Erro na rota de ai_config:', error)
    return NextResponse.json(
      { error: 'Erro ao processar requisicao' },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const supabase = await createClient()

    // Verificar autenticacao
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 })
    }

    // Buscar config do usuario atual (RLS garante acesso apenas aos proprios dados)
    const { data: configs, error } = await supabase
      .from('ai_config')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(1)

    if (error) {
      console.error('[v0] Erro ao buscar ai_config:', error)
      return NextResponse.json(
        { error: 'Erro ao buscar configuracoes' },
        { status: 500 }
      )
    }

    const config = configs?.[0] || null

    return NextResponse.json({
      success: true,
      config,
    })
  } catch (error) {
    console.error('[v0] Erro na rota GET de ai_config:', error)
    return NextResponse.json(
      { error: 'Erro ao processar requisicao' },
      { status: 500 }
    )
  }
}
