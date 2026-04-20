-- Adicionar colunas de Logística à tabela Events
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS time_delivery TIME;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS time_collection TIME;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS logistica_status TEXT DEFAULT 'Pendente';
