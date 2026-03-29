-- Atualizar configuração existente para ativa (ou inserir se não existir)
INSERT INTO public.ai_config (
  user_id,
  tipo_ia,
  prompt_personalizado,
  delay_min,
  delay_max,
  ativo
) 
SELECT
  (SELECT id FROM auth.users LIMIT 1)::uuid,
  'openai',
  'Você é um assistente amigável e prestativo. Responda de forma natural e conversacional.',
  2,
  5,
  true
WHERE EXISTS (SELECT 1 FROM auth.users LIMIT 1)
ON CONFLICT (user_id) DO UPDATE SET
  ativo = true,
  updated_at = NOW();

-- Verificar se foi inserida/atualizada
SELECT id, user_id, tipo_ia, ativo FROM public.ai_config WHERE ativo = true;
