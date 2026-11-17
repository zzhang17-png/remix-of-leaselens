CREATE TABLE public.calendar_tour_receipts (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL,
 visit_id text NOT NULL,
 unit_id text NOT NULL,
 review jsonb NOT NULL,
 status text NOT NULL DEFAULT 'creating' CHECK (status IN ('creating','created','failed','unknown')),
 google_event_id text,
 google_event_url text,
 error text,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (user_id, visit_id)
);
GRANT SELECT ON public.calendar_tour_receipts TO authenticated;
GRANT ALL ON public.calendar_tour_receipts TO service_role;
ALTER TABLE public.calendar_tour_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Renters read own Calendar receipts" ON public.calendar_tour_receipts FOR SELECT TO authenticated USING (auth.uid() = user_id);