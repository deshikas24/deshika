-- Private tracking tokens: no browser access at all; only server code (service role) reads/writes.
CREATE TABLE public.tracking_secrets (
  key text PRIMARY KEY CHECK (key IN ('meta_capi_token','meta_test_code','tiktok_api_token','tiktok_test_code')),
  value text NOT NULL CHECK (char_length(value) <= 1000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.tracking_secrets TO service_role;
ALTER TABLE public.tracking_secrets ENABLE ROW LEVEL SECURITY;

-- Server-side event results (no secrets stored).
CREATE TABLE public.tracking_event_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('meta','tiktok')),
  event_name text NOT NULL,
  event_id text NOT NULL,
  ok boolean NOT NULL,
  status_code integer,
  message text,
  is_test boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tracking_event_log_created_idx ON public.tracking_event_log (created_at DESC);
CREATE INDEX tracking_event_log_dedupe_idx ON public.tracking_event_log (provider, event_id) WHERE ok;
GRANT SELECT ON public.tracking_event_log TO authenticated;
GRANT ALL ON public.tracking_event_log TO service_role;
ALTER TABLE public.tracking_event_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read tracking log" ON public.tracking_event_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));