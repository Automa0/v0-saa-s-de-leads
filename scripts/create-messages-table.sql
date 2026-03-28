-- Create messages table for conversation history
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT now()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_messages_phone_created_at ON messages(phone, created_at DESC);

-- Enable RLS
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- RLS policy: anyone can read/write messages (webhook access)
CREATE POLICY "Allow all access to messages" ON messages
  FOR ALL
  USING (true)
  WITH CHECK (true);

COMMENT ON TABLE messages IS 'Armazena o histórico de mensagens entre usuários e IA para manter contexto de conversa';
COMMENT ON COLUMN messages.phone IS 'Número de telefone do usuário (identificador único)';
COMMENT ON COLUMN messages.role IS 'Papel da mensagem: user (usuário) ou assistant (IA)';
COMMENT ON COLUMN messages.content IS 'Conteúdo da mensagem';
