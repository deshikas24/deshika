CREATE TABLE public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  source text NOT NULL DEFAULT 'homepage',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT newsletter_email_format CHECK (char_length(email) <= 254 AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  CONSTRAINT newsletter_source_len CHECK (char_length(source) <= 40)
);
CREATE UNIQUE INDEX newsletter_subscribers_email_key ON public.newsletter_subscribers (lower(email));
GRANT INSERT ON public.newsletter_subscribers TO anon, authenticated;
GRANT SELECT, DELETE ON public.newsletter_subscribers TO authenticated;
GRANT ALL ON public.newsletter_subscribers TO service_role;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can subscribe" ON public.newsletter_subscribers FOR INSERT TO anon, authenticated WITH CHECK (source = 'homepage');
CREATE POLICY "Admins read subscribers" ON public.newsletter_subscribers FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins remove subscribers" ON public.newsletter_subscribers FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.best_selling_product_ids(_limit int DEFAULT 8)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT oi.product_id
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  JOIN products p ON p.id = oi.product_id AND p.is_active
  WHERE NOT o.is_test AND o.status NOT IN ('cancelled', 'returned')
  GROUP BY oi.product_id
  ORDER BY sum(oi.quantity) DESC, oi.product_id
  LIMIT least(greatest(coalesce(_limit, 8), 1), 24)
$$;
REVOKE ALL ON FUNCTION public.best_selling_product_ids(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.best_selling_product_ids(int) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.product_review_stats()
RETURNS TABLE(product_id uuid, review_count int, avg_rating numeric) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.product_id, count(*)::int, round(avg(r.rating)::numeric, 1)
  FROM reviews r JOIN products p ON p.id = r.product_id AND p.is_active
  WHERE r.is_approved
  GROUP BY r.product_id
$$;
REVOKE ALL ON FUNCTION public.product_review_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.product_review_stats() TO anon, authenticated, service_role;

UPDATE public.categories SET is_active = false, show_on_homepage = false WHERE slug IN ('everyday-wear', 'home-living', 'accessories');

INSERT INTO public.site_settings (key, value) VALUES ('homepage', '{"sections":[{"id":"hero","visible":true},{"id":"categories","visible":true},{"id":"featured","visible":true},{"id":"promos","visible":true},{"id":"newArrivals","visible":true},{"id":"bestSellers","visible":true},{"id":"trust","visible":true},{"id":"newsletter","visible":true},{"id":"offers","visible":false}]}'::jsonb)
ON CONFLICT (key) DO UPDATE SET value = jsonb_set(coalesce(public.site_settings.value, '{}'::jsonb), '{sections}', EXCLUDED.value->'sections');