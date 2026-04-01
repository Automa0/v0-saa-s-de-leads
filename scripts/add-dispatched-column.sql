-- Adicionar coluna para marcar leads como disparados
ALTER TABLE public.leads 
ADD COLUMN IF NOT EXISTS disparado boolean DEFAULT false;

ALTER TABLE public.leads 
ADD COLUMN IF NOT EXISTS disparado_at timestamp with time zone;

-- Criar índice para melhorar performance de queries
CREATE INDEX IF NOT EXISTS idx_leads_disparado ON public.leads(disparado);

-- Verificar colunas adicionadas
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'leads' AND table_schema = 'public';
