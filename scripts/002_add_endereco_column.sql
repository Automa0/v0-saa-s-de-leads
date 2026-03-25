-- Adicionar coluna de endereço se não existir
ALTER TABLE public.leads 
ADD COLUMN IF NOT EXISTS endereco TEXT;

-- Criar índice na coluna cidade para melhor performance
CREATE INDEX IF NOT EXISTS leads_cidade_idx ON public.leads(cidade);
