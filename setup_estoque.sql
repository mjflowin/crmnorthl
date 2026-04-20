-- Adicionar campos de imagem e valorização ao Inventário
ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS valor_reposicao NUMERIC DEFAULT 0;
ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS valor_locacao NUMERIC DEFAULT 0;
