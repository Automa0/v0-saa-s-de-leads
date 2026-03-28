-- Adicionar campos para controlar comportamento de mensagens
ALTER TABLE config ADD COLUMN IF NOT EXISTS max_messages_per_response INTEGER DEFAULT 2;
ALTER TABLE config ADD COLUMN IF NOT EXISTS message_split_enabled BOOLEAN DEFAULT true;
ALTER TABLE config ADD COLUMN IF NOT EXISTS typing_simulation_enabled BOOLEAN DEFAULT true;
ALTER TABLE config ADD COLUMN IF NOT EXISTS typing_delay_min INTEGER DEFAULT 15;
ALTER TABLE config ADD COLUMN IF NOT EXISTS typing_delay_max INTEGER DEFAULT 25;
ALTER TABLE config ADD COLUMN IF NOT EXISTS message_delay_min INTEGER DEFAULT 30;
ALTER TABLE config ADD COLUMN IF NOT EXISTS message_delay_max INTEGER DEFAULT 40;
