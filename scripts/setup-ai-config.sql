-- Disable RLS on ai_config para o webhook poder ler
ALTER TABLE public.ai_config DISABLE ROW LEVEL SECURITY;

-- Criar configuração padrão pública
INSERT INTO public.ai_config (
  user_id,
  tipo_ia,
  prompt_personalizado,
  delay_min,
  delay_max,
  ativo
) 
SELECT
  (SELECT id FROM auth.users ORDER BY created_at ASC LIMIT 1),
  'openai',
  'Você é um assistente amigável e prestativo. Responda de forma concisa e natural.',
  2,
  5,
  true
WHERE NOT EXISTS (SELECT 1 FROM public.ai_config LIMIT 1)
AND EXISTS (SELECT 1 FROM auth.users LIMIT 1);

-- Re-enable RLS
ALTER TABLE public.ai_config ENABLE ROW LEVEL SECURITY;

-- Verificar resultado
SELECT id, user_id, tipo_ia, prompt_personalizado, ativo FROM public.ai_config ORDER BY created_at DESC LIMIT 1;
