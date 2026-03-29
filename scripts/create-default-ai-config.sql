-- Criar configuração padrão na tabela ai_config se não existir
INSERT INTO public.ai_config (
  tipo_ia,
  prompt_personalizado,
  contexto_url,
  palavras_proibidas,
  delay_min,
  delay_max,
  ativo,
  created_at,
  updated_at
) 
SELECT
  'openai',
  'Você é um assistente inteligente e amigável. Responda de forma natural e conversacional. Seja útil, respeitoso e honesto.',
  NULL,
  ARRAY[]::text[],
  2,
  5,
  true,
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM public.ai_config WHERE ativo = true LIMIT 1
);

-- Confirmação
SELECT COUNT(*) as "Total de configurações ativas" FROM public.ai_config WHERE ativo = true;
