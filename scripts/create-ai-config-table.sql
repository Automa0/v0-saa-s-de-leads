-- Criar tabela de configuração da IA por usuário
CREATE TABLE IF NOT EXISTS ai_config (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tipo_ia text NOT NULL DEFAULT 'vendedor',
  prompt_personalizado text NOT NULL DEFAULT '',
  palavras_proibidas text[] NOT NULL DEFAULT ARRAY['leadhub', 'sistema', 'plataforma', 'automacao', 'robo'],
  delay_min integer NOT NULL DEFAULT 1500,
  delay_max integer NOT NULL DEFAULT 4000,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  UNIQUE(user_id)
);

-- Habilitar RLS
ALTER TABLE ai_config ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
CREATE POLICY "ai_config_select_own" ON ai_config
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "ai_config_insert_own" ON ai_config
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "ai_config_update_own" ON ai_config
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "ai_config_delete_own" ON ai_config
  FOR DELETE USING (auth.uid() = user_id);
