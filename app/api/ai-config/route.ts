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
      ai_prompt,
      delay_min = 1,
      delay_max = 5,
      ai_rules = '',
      ai_instruction = '',
      ai_context_url = '',
      split_messages = true,
      max_message_parts = 3,
      typing_min = 15,
      typing_max = 25,
    } = body

    // Validar dados
    if (!ai_prompt) {
      return NextResponse.json(
        { error: 'Instrucao da IA e obrigatoria' },
        { status: 400 }
      )
    }

    // Verificar se ja existe config (pega o primeiro registro)
    const { data: existingConfigs } = await supabase
      .from('config')
      .select('id')
      .limit(1)

    const existingConfig = existingConfigs?.[0]

    let result

    if (existingConfig) {
      // Atualizar configuracao existente
      result = await supabase
        .from('config')
        .update({
          ai_prompt,
          delay_min,
          delay_max,
          ai_rules,
          ai_instruction,
          ai_context_url,
          split_messages,
          max_message_parts,
          typing_min,
          typing_max,
        })
        .eq('id', existingConfig.id)
        .select()
    } else {
      // Criar nova configuracao
      result = await supabase
        .from('config')
        .insert({
          ai_prompt,
          delay_min,
          delay_max,
          ai_rules,
          ai_instruction,
          ai_context_url,
          split_messages,
          max_message_parts,
          typing_min,
          typing_max,
        })
        .select()
    }

    if (result.error) {
      console.error('[v0] Erro ao salvar config:', result.error)
      return NextResponse.json(
        { error: 'Erro ao salvar configuracoes' },
        { status: 500 }
      )
    }

    console.log('[v0] Config salva:', result.data)

    return NextResponse.json({
      success: true,
      config: result.data?.[0] || result.data,
    })
  } catch (error) {
    console.error('[v0] Erro na rota de config:', error)
    return NextResponse.json(
      { error: 'Erro ao processar requisicao' },
      { status: 500 }
    )
  }
}

export async function GET() {
  try {
    const supabase = await createClient()

    // Buscar a primeira config da tabela (sem filtros)
    const { data: configs, error } = await supabase
      .from('config')
      .select('*')
      .limit(1)

    console.log('[v0] CONFIG CARREGADA:', configs)

    if (error) {
      console.error('[v0] Erro ao buscar config:', error)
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
    console.error('[v0] Erro na rota GET de config:', error)
    return NextResponse.json(
      { error: 'Erro ao processar requisicao' },
      { status: 500 }
    )
  }
}
