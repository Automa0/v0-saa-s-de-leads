-- Verificar se há dados na tabela
SELECT COUNT(*) as total FROM public.ai_config;

-- Inserir configuração padrão se não existir
INSERT INTO public.ai_config (
  user_id,
  tipo_ia,
  prompt_personalizado,
  delay_min,
  delay_max,
  ativo
)
SELECT 
  id,
  'openai',
  'Você é um assistente comercial amigável e prestativo. Responda de forma natural e conversacional. Seja útil, respeitoso e direto ao ponto.',
  2,
  5,
  true
FROM auth.users
LIMIT 1
ON CONFLICT (user_id) DO UPDATE SET
  ativo = true,
  updated_at = NOW();

-- Verificar dados inseridos
SELECT id, tipo_ia, prompt_personalizado, ativo FROM public.ai_config;
