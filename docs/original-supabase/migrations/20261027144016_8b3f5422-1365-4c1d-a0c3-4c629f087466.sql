ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seo_title text CHECK (seo_title IS NULL OR char_length(seo_title) <= 70),
  ADD COLUMN IF NOT EXISTS seo_description text CHECK (seo_description IS NULL OR char_length(seo_description) <= 170);
INSERT INTO public.site_settings (key, value) VALUES ('seo', '{}'::jsonb) ON CONFLICT (key) DO NOTHING;