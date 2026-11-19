CREATE TABLE public.unit_cost_notebooks (
  owner_id uuid NOT NULL,
  unit_id text NOT NULL,
  notebook jsonb NOT NULL DEFAULT '{"questions":[],"notes":""}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, unit_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.unit_cost_notebooks TO authenticated;
GRANT ALL ON public.unit_cost_notebooks TO service_role;
ALTER TABLE public.unit_cost_notebooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own cost notebook" ON public.unit_cost_notebooks FOR SELECT TO authenticated USING ((SELECT auth.uid()) = owner_id);
CREATE POLICY "Create own cost notebook" ON public.unit_cost_notebooks FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = owner_id);
CREATE POLICY "Edit own cost notebook" ON public.unit_cost_notebooks FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = owner_id) WITH CHECK ((SELECT auth.uid()) = owner_id);
CREATE POLICY "Delete own cost notebook" ON public.unit_cost_notebooks FOR DELETE TO authenticated USING ((SELECT auth.uid()) = owner_id);