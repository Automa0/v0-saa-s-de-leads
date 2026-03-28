-- Adicionar colunas com nomes corretos para configuração de mensagens
ALTER TABLE config ADD COLUMN IF NOT EXISTS split_messages BOOLEAN DEFAULT true;
ALTER TABLE config ADD COLUMN IF NOT EXISTS max_message_parts INTEGER DEFAULT 3;
ALTER TABLE config ADD COLUMN IF NOT EXISTS typing_min INTEGER DEFAULT 15;
ALTER TABLE config ADD COLUMN IF NOT EXISTS typing_max INTEGER DEFAULT 25;
