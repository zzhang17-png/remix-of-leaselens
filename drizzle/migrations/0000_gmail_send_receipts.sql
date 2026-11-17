CREATE TABLE public.gmail_send_receipts (
 id uuid PRIMARY KEY,
 user_id uuid NOT NULL,
 unit_id text NOT NULL,
 recipient text NOT NULL,
 subject text NOT NULL,
 body text NOT NULL,
 status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending','sent','failed','unknown')),
 gmail_message_id text,
 gmail_thread_id text,
 sent_at timestamptz,
 timestamp_source text,
 error text,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.gmail_send_receipts TO authenticated;
GRANT ALL ON public.gmail_send_receipts TO service_role;
ALTER TABLE public.gmail_send_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Renters read own Gmail receipts" ON public.gmail_send_receipts FOR SELECT TO authenticated USING (auth.uid() = user_id);