-- Simplificar tabela config: manter apenas campos essenciais
-- Adicionar campo para URL de contexto externo

ALTER TABLE config
DROP COLUMN IF EXISTS ai_style CASCADE;

ALTER TABLE config
ADD COLUMN IF NOT EXISTS ai_context_url TEXT;
