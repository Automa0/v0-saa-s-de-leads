-- Adicionar coluna media_delay na tabela dispatch_config
ALTER TABLE dispatch_config 
ADD COLUMN IF NOT EXISTS media_delay INTEGER DEFAULT 3;

-- Comentário explicativo
COMMENT ON COLUMN dispatch_config.media_delay IS 'Delay em segundos entre envio de texto e mídia';
