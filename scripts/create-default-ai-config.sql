-- Criar configuração padrão na tabela ai_config se não existir
INSERT INTO ai_config (
  user_id,
  nome,
  tipo_ia,
  prompt_personalizado,
  contexto_url,
  palavras_proibidas,
  ativo,
  created_at,
  updated_at
) VALUES (
  NULL,
  'Configuração Padrão',
  'openai',
  'Você é um assistente inteligente e amigável. Responda de forma natural e conversacional. Seja útil, respeitoso e honesto.',
  NULL,
  ARRAY[]::text[],
  true,
  NOW(),
  NOW()
)
ON CONFLICT DO NOTHING;

-- Garantir que pelo menos uma configuração está ativa
UPDATE ai_config 
SET ativo = true, updated_at = NOW()
WHERE id = (
  SELECT id FROM ai_config 
  ORDER BY COALESCE(user_id, '00000000-0000-0000-0000-000000000000'::uuid)
  LIMIT 1
);
