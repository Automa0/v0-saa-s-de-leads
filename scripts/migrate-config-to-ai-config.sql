-- Migration: Adicionar coluna contexto_url ao ai_config e remover tabela config antiga

-- 1. Adicionar coluna contexto_url se nao existir
ALTER TABLE ai_config 
ADD COLUMN IF NOT EXISTS contexto_url TEXT;

-- 2. Confirmar que todas as colunas necessarias existem
-- As colunas ja existentes: id, user_id, prompt_personalizado, delay_min, delay_max, tipo_ia, palavras_proibidas, ativo, created_at, updated_at

-- 3. Dropar a tabela config antiga (nao mais necessaria)
DROP TABLE IF EXISTS config;

-- 4. Verificar estrutura final
-- SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'ai_config';
