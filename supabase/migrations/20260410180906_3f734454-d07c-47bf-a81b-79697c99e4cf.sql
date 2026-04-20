
-- Add categoria column to inventory
ALTER TABLE public.inventory ADD COLUMN IF NOT EXISTS categoria text DEFAULT 'Geral';

-- Clear existing inventory to repopulate
DELETE FROM public.inventory;

-- EVENTS policies
DROP POLICY IF EXISTS "Admins can delete events" ON public.events;
DROP POLICY IF EXISTS "Admins can insert events" ON public.events;
DROP POLICY IF EXISTS "Admins can update events" ON public.events;

CREATE POLICY "Admin or proprietario can insert events" ON public.events FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role));
CREATE POLICY "Admin or proprietario can update events" ON public.events FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role));
CREATE POLICY "Admin or proprietario can delete events" ON public.events FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role));

-- FINANCES
DROP POLICY IF EXISTS "Admins can manage finances" ON public.finances;
CREATE POLICY "Admin or proprietario can manage finances" ON public.finances FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role));

-- INVENTORY
DROP POLICY IF EXISTS "Admins can manage inventory" ON public.inventory;
CREATE POLICY "Admin or proprietario can manage inventory" ON public.inventory FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role));

-- LEADS
DROP POLICY IF EXISTS "Admin or gestor can insert leads" ON public.leads;
DROP POLICY IF EXISTS "Admin or gestor can update leads" ON public.leads;
DROP POLICY IF EXISTS "Admins can delete leads" ON public.leads;

CREATE POLICY "Authorized users can insert leads" ON public.leads FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role) OR has_role(auth.uid(), 'gestor'::app_role));
CREATE POLICY "Authorized users can update leads" ON public.leads FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role) OR has_role(auth.uid(), 'gestor'::app_role));
CREATE POLICY "Admin or proprietario can delete leads" ON public.leads FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role));

-- USER_ROLES
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
CREATE POLICY "Admin or proprietario can manage roles" ON public.user_roles FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'proprietario'::app_role));
