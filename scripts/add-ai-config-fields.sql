-- Add new AI configuration fields to config table
ALTER TABLE config
ADD COLUMN IF NOT EXISTS ai_rules TEXT DEFAULT 'Sem regras definidas',
ADD COLUMN IF NOT EXISTS ai_instruction TEXT DEFAULT 'Você é um assistente de vendas profissional.',
ADD COLUMN IF NOT EXISTS ai_style TEXT DEFAULT 'Comunicação clara, profissional e amigável';

-- Create index on updated_at for performance
CREATE INDEX IF NOT EXISTS idx_config_updated_at ON config(updated_at DESC);

COMMENT ON COLUMN config.ai_rules IS 'Regras rígidas: o que a IA NUNCA pode falar (prioridade máxima)';
COMMENT ON COLUMN config.ai_instruction IS 'Instrução principal: define o comportamento, objetivo e contexto da IA';
COMMENT ON COLUMN config.ai_style IS 'Estilo de comunicação: como a IA se comunica com os usuários';
