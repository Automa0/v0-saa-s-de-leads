-- Adicionar policy para permitir leitura pública da configuração de IA
-- Isso permite que o webhook (sem autenticação) leia a configuração

-- Criar policy para SELECT público na tabela ai_config
CREATE POLICY "ai_config_public_read" ON public.ai_config
FOR SELECT
TO anon
USING (true);

-- Verificar se policy foi criada
SELECT policyname, cmd FROM pg_policies WHERE tablename = 'ai_config';
