
DROP POLICY "Authenticated users can insert leads" ON public.leads;
DROP POLICY "Authenticated users can update leads" ON public.leads;

CREATE POLICY "Admin or gestor can insert leads" ON public.leads
  FOR INSERT TO authenticated WITH CHECK (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gestor')
  );

CREATE POLICY "Admin or gestor can update leads" ON public.leads
  FOR UPDATE TO authenticated USING (
    public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gestor')
  );
