-- Adicionar policy de leitura e escrita pública para dispatch_config
DROP POLICY IF EXISTS "dispatch_config_public_read" ON public.dispatch_config;
DROP POLICY IF EXISTS "dispatch_config_public_write" ON public.dispatch_config;

CREATE POLICY "dispatch_config_public_read" ON public.dispatch_config
  FOR SELECT USING (true);

CREATE POLICY "dispatch_config_public_write" ON public.dispatch_config
  FOR ALL USING (true) WITH CHECK (true);

-- Verificar
SELECT 'Policy adicionada com sucesso!' as status;
