-- Inserir configuração padrão simples
INSERT INTO public.ai_config (
  tipo_ia,
  prompt_personalizado,
  delay_min,
  delay_max,
  ativo
) VALUES (
  'openai',
  'Você é um assistente amigável e prestativo. Responda de forma natural e conversacional.',
  2,
  5,
  true
);

-- Verificar se foi inserida
SELECT id, tipo_ia, ativo FROM public.ai_config WHERE ativo = true;
