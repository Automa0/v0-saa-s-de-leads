-- Adicionar coluna messages na tabela dispatch_config
-- Esta coluna armazena as múltiplas mensagens para disparo aleatório

ALTER TABLE dispatch_config 
ADD COLUMN IF NOT EXISTS messages JSONB DEFAULT '[]'::jsonb;

-- Comentário para documentação
COMMENT ON COLUMN dispatch_config.messages IS 'Array de mensagens com suporte a mídia para disparo aleatório';
