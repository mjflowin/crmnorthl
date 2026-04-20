-- Tabela de Clientes
CREATE TABLE IF NOT EXISTS public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  whatsapp TEXT,
  documento TEXT,
  endereco TEXT,
  faturamento_total NUMERIC(10,2) DEFAULT 0,
  fidelity_level TEXT DEFAULT 'Bronze',
  historico_notas TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin or proprietario can manage clients" ON public.clients
  FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role));

CREATE POLICY "Gestor can view clients" ON public.clients
  FOR SELECT TO authenticated USING (has_role(auth.uid(), 'gestor'::app_role));

-- Atualizar Tabela de Eventos para linkar ao Cliente
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL;

-- Criar Bucket de Armazenamento para Documentos
INSERT INTO storage.buckets (id, name, public) VALUES ('clients_docs', 'clients_docs', false) ON CONFLICT DO NOTHING;

CREATE POLICY "Authenticated users can upload docs" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'clients_docs');
CREATE POLICY "Authenticated users can view docs" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'clients_docs');
