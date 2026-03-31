-- Criar tabela para configurações de disparo humanizado
CREATE TABLE IF NOT EXISTS public.dispatch_config (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  block_size integer DEFAULT 10,
  delay_min integer DEFAULT 60,
  delay_max integer DEFAULT 240,
  pause_block_min integer DEFAULT 2400,
  pause_block_max integer DEFAULT 4200,
  stop_time text DEFAULT '19:00',
  mensagens text[] DEFAULT ARRAY['Olá! Vi seu contato e gostaria de apresentar nossos serviços. Podemos conversar?']::text[],
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  UNIQUE(user_id)
);

-- Habilitar RLS
ALTER TABLE public.dispatch_config ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "dispatch_config_select_own" ON public.dispatch_config
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "dispatch_config_insert_own" ON public.dispatch_config
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "dispatch_config_update_own" ON public.dispatch_config
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "dispatch_config_delete_own" ON public.dispatch_config
  FOR DELETE USING (auth.uid() = user_id);

-- Verificar criacao
SELECT 'Tabela dispatch_config criada com sucesso!' as status;
