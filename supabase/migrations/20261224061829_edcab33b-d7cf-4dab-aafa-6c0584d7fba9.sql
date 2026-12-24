-- ===== contact, returns, landing pages =====
CREATE TABLE public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 255),
  phone text CHECK (phone IS NULL OR char_length(phone) <= 30),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.contact_messages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_messages TO authenticated;
GRANT ALL ON public.contact_messages TO service_role;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone sends unread message" ON public.contact_messages FOR INSERT TO anon, authenticated WITH CHECK (NOT is_read);
CREATE POLICY "Admins read messages" ON public.contact_messages FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update messages" ON public.contact_messages FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete messages" ON public.contact_messages FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER contact_messages_updated BEFORE UPDATE ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.return_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 5 AND 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.return_requests TO authenticated;
GRANT ALL ON public.return_requests TO service_role;
ALTER TABLE public.return_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers request return for own delivered order" ON public.return_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'pending' AND EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid() AND o.status = 'delivered'));
CREATE POLICY "Customers read own returns" ON public.return_requests FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update returns" ON public.return_requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete returns" ON public.return_requests FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER return_requests_updated BEFORE UPDATE ON public.return_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.landing_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 150),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 80),
  is_published boolean NOT NULL DEFAULT false,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  settings_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX landing_pages_product_id_idx ON public.landing_pages (product_id) WHERE product_id IS NOT NULL;
GRANT SELECT ON public.landing_pages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.landing_pages TO authenticated;
GRANT ALL ON public.landing_pages TO service_role;
ALTER TABLE public.landing_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read published landing pages" ON public.landing_pages FOR SELECT TO anon, authenticated USING (is_published);
CREATE POLICY "Admins read landing pages" ON public.landing_pages FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins insert landing pages" ON public.landing_pages FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update landing pages" ON public.landing_pages FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete landing pages" ON public.landing_pages FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER landing_pages_updated BEFORE UPDATE ON public.landing_pages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.landing_page_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  landing_page_id uuid NOT NULL REFERENCES public.landing_pages(id) ON DELETE CASCADE,
  section_type text NOT NULL,
  content_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT landing_page_sections_section_type_check CHECK (section_type = ANY (ARRAY['hero'::text,'rich_text'::text,'product_grid'::text,'benefits'::text,'reviews'::text,'cta'::text,'product_showcase'::text,'problem_solution'::text,'video_showcase'::text]))
);
CREATE INDEX landing_page_sections_page_idx ON public.landing_page_sections(landing_page_id, display_order);
GRANT SELECT ON public.landing_page_sections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.landing_page_sections TO authenticated;
GRANT ALL ON public.landing_page_sections TO service_role;
ALTER TABLE public.landing_page_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read sections of published pages" ON public.landing_page_sections FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.landing_pages p WHERE p.id = landing_page_id AND p.is_published));
CREATE POLICY "Admins read sections" ON public.landing_page_sections FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins insert sections" ON public.landing_page_sections FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update sections" ON public.landing_page_sections FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete sections" ON public.landing_page_sections FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER landing_page_sections_updated BEFORE UPDATE ON public.landing_page_sections FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.landing_reviews (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  landing_page_id uuid NOT NULL REFERENCES public.landing_pages(id) ON DELETE CASCADE,
  author_name text NOT NULL CHECK (length(trim(author_name)) BETWEEN 2 AND 60),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL CHECK (length(trim(comment)) BETWEEN 5 AND 1000),
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_landing_reviews_page_approved ON public.landing_reviews (landing_page_id, is_approved, created_at DESC);
GRANT SELECT, INSERT ON public.landing_reviews TO anon, authenticated;
GRANT UPDATE, DELETE ON public.landing_reviews TO authenticated;
GRANT ALL ON public.landing_reviews TO service_role;
ALTER TABLE public.landing_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can read approved landing reviews" ON public.landing_reviews FOR SELECT TO anon USING (is_approved = true);
CREATE POLICY "Signed-in users and admins can read landing reviews" ON public.landing_reviews FOR SELECT TO authenticated USING (is_approved = true OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Anyone can submit pending landing reviews" ON public.landing_reviews FOR INSERT TO anon, authenticated WITH CHECK (is_approved = false);
CREATE POLICY "Admins can update landing reviews" ON public.landing_reviews FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete landing reviews" ON public.landing_reviews FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER update_landing_reviews_updated_at BEFORE UPDATE ON public.landing_reviews FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Admins read profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- ===== product extras, categories =====
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS video_url text,
  ADD COLUMN IF NOT EXISTS features text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS faqs jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS show_on_homepage boolean NOT NULL DEFAULT true;
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='categories' LOOP
    EXECUTE format('DROP POLICY %I ON public.categories', p.policyname);
  END LOOP;
END $$;
CREATE POLICY "Public reads active categories" ON public.categories FOR SELECT TO anon, authenticated USING (is_active = true);
CREATE POLICY "Admins read all categories" ON public.categories FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins add categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins edit categories" ON public.categories FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete categories" ON public.categories FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- ===== orders: fees, test flag, order number, returned status, recycle bin =====
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (payment_fee >= 0), ADD COLUMN IF NOT EXISTS sender_number text;
ALTER TABLE public.orders ADD COLUMN is_test boolean NOT NULL DEFAULT false;
CREATE SEQUENCE public.orders_order_number_seq START WITH 1001;
ALTER TABLE public.orders ADD COLUMN order_number bigint;
WITH numbered AS (SELECT id, row_number() OVER (ORDER BY created_at, id) AS rn FROM public.orders)
UPDATE public.orders o SET order_number = 1000 + n.rn FROM numbered n WHERE n.id = o.id;
SELECT setval('public.orders_order_number_seq', GREATEST(1000, COALESCE((SELECT max(order_number) FROM public.orders), 1000)));
ALTER TABLE public.orders ALTER COLUMN order_number SET DEFAULT nextval('public.orders_order_number_seq');
ALTER TABLE public.orders ALTER COLUMN order_number SET NOT NULL;
ALTER TABLE public.orders ADD CONSTRAINT orders_order_number_key UNIQUE (order_number);
ALTER SEQUENCE public.orders_order_number_seq OWNED BY public.orders.order_number;
GRANT USAGE, SELECT ON SEQUENCE public.orders_order_number_seq TO service_role;
ALTER TABLE public.orders DROP CONSTRAINT orders_status_valid;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_valid CHECK (status IN ('pending','confirmed','shipped','delivered','cancelled','returned'));
CREATE INDEX IF NOT EXISTS orders_is_test_idx ON public.orders (is_test);
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS orders_deleted_at_idx ON public.orders (deleted_at) WHERE deleted_at IS NOT NULL;

DROP POLICY IF EXISTS "Customers read own orders" ON public.orders;
CREATE POLICY "Customers read own orders" ON public.orders FOR SELECT TO authenticated USING (user_id = auth.uid() AND deleted_at IS NULL);
DROP POLICY IF EXISTS "Customers read own order items" ON public.order_items;
CREATE POLICY "Customers read own order items" ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.user_id = auth.uid() AND o.deleted_at IS NULL));
GRANT UPDATE (status, is_test, deleted_at) ON public.orders TO authenticated;
GRANT DELETE ON public.orders TO authenticated;
CREATE POLICY "Admins permanently delete binned orders" ON public.orders FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') AND deleted_at IS NOT NULL);

CREATE OR REPLACE FUNCTION public.place_store_order(p_customer jsonb, p_items jsonb, p_checkout_key uuid, p_receipt_token uuid, p_user_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE v_order uuid; v_existing public.orders%ROWTYPE; v_item jsonb; v_product public.products%ROWTYPE; v_variant public.product_variants%ROWTYPE; v_vid uuid; v_has_variants boolean; v_quantity integer; v_total numeric := 0; v_hash text; v_price numeric; v_name text;
 v_method text := p_customer->>'paymentMethod'; v_area text := p_customer->>'deliveryArea'; v_txn text := nullif(trim(coalesce(p_customer->>'transactionId','')),''); v_ship jsonb; v_fee numeric; v_sender text := nullif(trim(coalesce(p_customer->>'senderNumber','')),''); v_pfee numeric := 0; v_pct numeric;
 v_coupon text := nullif(trim(coalesce(p_customer->>'couponCode','')),''); v_code text; v_discount numeric := 0; v_err text;
BEGIN
 IF p_checkout_key IS NULL OR p_receipt_token IS NULL OR p_customer IS NULL OR p_items IS NULL THEN RAISE EXCEPTION 'Invalid checkout'; END IF;
 IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 100 THEN RAISE EXCEPTION 'Invalid cart'; END IF;
 IF coalesce(length(trim(p_customer->>'name')),0) NOT BETWEEN 1 AND 100 OR coalesce(length(trim(p_customer->>'address')),0) NOT BETWEEN 5 AND 1000 OR coalesce(length(trim(p_customer->>'city')),0) NOT BETWEEN 1 AND 100 OR coalesce(p_customer->>'phone','') !~ '^(\+?880|0)1[3-9][0-9]{8}$' THEN RAISE EXCEPTION 'Invalid customer details'; END IF;
 IF v_method IS NULL OR v_method NOT IN ('cash_on_delivery','bkash','nagad') OR v_area IS NULL OR v_area NOT IN ('inside_dhaka','outside_dhaka') THEN RAISE EXCEPTION 'Invalid customer details'; END IF;
 SELECT value INTO v_ship FROM public.site_settings WHERE key = 'shipping';
 IF (v_method = 'cash_on_delivery' AND coalesce((v_ship->>'codEnabled')::boolean, true) = false) OR (v_method = 'bkash' AND coalesce((v_ship->>'bkashEnabled')::boolean, true) = false) OR (v_method = 'nagad' AND coalesce((v_ship->>'nagadEnabled')::boolean, true) = false) THEN RAISE EXCEPTION 'This payment method is not available'; END IF;
 IF v_method = 'cash_on_delivery' THEN v_txn := NULL; v_sender := NULL;
 ELSIF v_txn IS NULL OR v_txn !~ '^[A-Za-z0-9]{4,40}$' THEN RAISE EXCEPTION 'Invalid transaction ID';
 ELSIF v_sender IS NULL OR v_sender !~ '^01[0-9]{9}$' THEN RAISE EXCEPTION 'Invalid sender number'; END IF;
 v_fee := CASE WHEN v_area = 'inside_dhaka' THEN coalesce((v_ship->>'insideDhaka')::numeric, 70) ELSE coalesce((v_ship->>'outsideDhaka')::numeric, 130) END;
 IF v_fee < 0 THEN v_fee := 0; END IF;
 v_hash := encode(digest((p_customer::text || p_items::text || coalesce(p_user_id::text,'')), 'sha256'),'hex');
 PERFORM pg_advisory_xact_lock(hashtextextended(p_checkout_key::text, 0));
 SELECT * INTO v_existing FROM public.orders WHERE checkout_key = p_checkout_key;
 IF FOUND THEN
   IF v_existing.receipt_hash <> encode(digest(p_receipt_token::text,'sha256'),'hex') OR v_existing.payload_hash <> v_hash THEN RAISE EXCEPTION 'Checkout already used'; END IF;
   RETURN v_existing.id;
 END IF;
 IF (SELECT count(DISTINCT (value->>'productId') || ':' || coalesce(value->>'variantId','')) FROM jsonb_array_elements(p_items)) <> jsonb_array_length(p_items) THEN RAISE EXCEPTION 'Duplicate cart items'; END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) ORDER BY value->>'productId', value->>'variantId' LOOP
   v_quantity := (v_item->>'quantity')::integer;
   v_vid := nullif(v_item->>'variantId','')::uuid;
   IF v_quantity IS NULL OR v_quantity < 1 OR v_quantity > 999 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
   SELECT * INTO v_product FROM public.products WHERE id = (v_item->>'productId')::uuid FOR UPDATE;
   IF NOT FOUND OR NOT v_product.is_active OR v_product.price < 0 THEN RAISE EXCEPTION 'A product is unavailable or its stock has changed'; END IF;
   v_has_variants := EXISTS (SELECT 1 FROM public.product_variants WHERE product_id = v_product.id);
   IF v_has_variants THEN
     IF v_vid IS NULL THEN RAISE EXCEPTION 'A product is unavailable or its stock has changed'; END IF;
     SELECT * INTO v_variant FROM public.product_variants WHERE id = v_vid AND product_id = v_product.id FOR UPDATE;
     IF NOT FOUND OR v_variant.stock < v_quantity THEN RAISE EXCEPTION 'A product is unavailable or its stock has changed'; END IF;
     v_total := v_total + coalesce(v_variant.price, v_product.price) * v_quantity;
   ELSE
     IF v_vid IS NOT NULL OR v_product.stock < v_quantity THEN RAISE EXCEPTION 'A product is unavailable or its stock has changed'; END IF;
     v_total := v_total + v_product.price * v_quantity;
   END IF;
 END LOOP;
 IF v_coupon IS NOT NULL THEN
   SELECT cc.code, cc.discount, cc.error INTO v_code, v_discount, v_err FROM public.check_coupon(v_coupon, v_total) cc;
   IF v_err IS NOT NULL THEN RAISE EXCEPTION 'Coupon invalid: %', v_err; END IF;
 END IF;
 IF v_method = 'bkash' THEN
   v_pct := coalesce((v_ship->>'bkashFeePercent')::numeric, 0);
   IF v_pct < 0 OR v_pct > 10 THEN v_pct := 0; END IF;
   v_pfee := round((v_total - v_discount + v_fee) * v_pct / 100);
 END IF;
 INSERT INTO public.orders(user_id,customer_name,phone,full_address,city,payment_method,delivery_area,shipping_fee,payment_fee,sender_number,transaction_id,coupon_code,discount,total,checkout_key,receipt_hash,payload_hash)
 VALUES(p_user_id,trim(p_customer->>'name'),p_customer->>'phone',trim(p_customer->>'address'),trim(p_customer->>'city'),v_method,v_area,v_fee,v_pfee,v_sender,v_txn,v_code,v_discount,v_total - v_discount + v_fee + v_pfee,p_checkout_key,encode(digest(p_receipt_token::text,'sha256'),'hex'),v_hash) RETURNING id INTO v_order;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
   SELECT * INTO v_product FROM public.products WHERE id = (v_item->>'productId')::uuid;
   v_quantity := (v_item->>'quantity')::integer;
   v_vid := nullif(v_item->>'variantId','')::uuid;
   v_price := v_product.price; v_name := v_product.name;
   IF v_vid IS NOT NULL THEN
     SELECT * INTO v_variant FROM public.product_variants WHERE id = v_vid;
     v_price := coalesce(v_variant.price, v_product.price);
     v_name := v_product.name || ' (' || concat_ws(' / ', nullif(trim(v_variant.size),''), nullif(trim(v_variant.color),'')) || ')';
     UPDATE public.product_variants SET stock = stock - v_quantity WHERE id = v_vid;
   ELSE
     UPDATE public.products SET stock = stock - v_quantity WHERE id = v_product.id;
   END IF;
   INSERT INTO public.order_items(order_id,product_id,variant_id,product_name,unit_price,quantity) VALUES(v_order,v_product.id,v_vid,v_name,v_price,v_quantity);
 END LOOP;
 RETURN v_order;
END; $$;
REVOKE ALL ON FUNCTION public.place_store_order(jsonb,jsonb,uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_store_order(jsonb,jsonb,uuid,uuid,uuid) TO service_role;

-- ===== tracking =====
CREATE TABLE public.tracking_secrets (
  key text PRIMARY KEY CHECK (key IN ('meta_capi_token','meta_test_code','tiktok_api_token','tiktok_test_code')),
  value text NOT NULL CHECK (char_length(value) <= 1000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.tracking_secrets TO service_role;
ALTER TABLE public.tracking_secrets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No browser access to tracking secrets" ON public.tracking_secrets AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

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

-- ===== newsletter, stats, notifications =====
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

CREATE OR REPLACE FUNCTION public.best_selling_product_ids(_limit integer DEFAULT 8)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT oi.product_id
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  JOIN products p ON p.id = oi.product_id AND p.is_active
  WHERE NOT o.is_test AND o.deleted_at IS NULL AND o.status NOT IN ('cancelled', 'returned')
  GROUP BY oi.product_id
  ORDER BY sum(oi.quantity) DESC, oi.product_id
  LIMIT least(greatest(coalesce(_limit, 8), 1), 24)
$$;
REVOKE ALL ON FUNCTION public.best_selling_product_ids(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.best_selling_product_ids(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.product_review_stats()
RETURNS TABLE(product_id uuid, review_count int, avg_rating numeric) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.product_id, count(*)::int, round(avg(r.rating)::numeric, 1)
  FROM reviews r JOIN products p ON p.id = r.product_id AND p.is_active
  WHERE r.is_approved
  GROUP BY r.product_id
$$;
REVOKE ALL ON FUNCTION public.product_review_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.product_review_stats() TO service_role;

CREATE TABLE public.notification_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT true,
  browser_enabled boolean NOT NULL DEFAULT true,
  admin_email text CHECK (admin_email IS NULL OR admin_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.notification_settings TO authenticated;
GRANT ALL ON public.notification_settings TO service_role;
ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read notification settings" ON public.notification_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update notification settings" ON public.notification_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER notification_settings_updated BEFORE UPDATE ON public.notification_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.notification_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ===== public reads limited to active inventory and allowlisted settings =====
DROP POLICY IF EXISTS "Public read products" ON public.products;
CREATE POLICY "Public read products" ON public.products FOR SELECT TO anon USING (is_active = true);
CREATE POLICY "Signed-in read products" ON public.products FOR SELECT TO authenticated USING (is_active = true OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Public read variants" ON public.product_variants;
CREATE POLICY "Public read variants" ON public.product_variants FOR SELECT TO anon
  USING (EXISTS (SELECT 1 FROM public.products AS p WHERE p.id = product_variants.product_id AND p.is_active = true));
CREATE POLICY "Signed-in read variants" ON public.product_variants FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products AS p WHERE p.id = product_variants.product_id AND p.is_active = true) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Public read settings" ON public.site_settings;
CREATE POLICY "Public read settings" ON public.site_settings FOR SELECT TO anon
  USING (key IN ('storefront', 'shipping', 'tracking', 'seo', 'promo', 'homepage', 'support'));
CREATE POLICY "Signed-in read settings" ON public.site_settings FOR SELECT TO authenticated
  USING (key IN ('storefront', 'shipping', 'tracking', 'seo', 'promo', 'homepage', 'support') OR public.has_role(auth.uid(), 'admin'));

-- ===== product videos folder =====
CREATE POLICY "Admins read product videos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'product-videos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins upload product videos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-videos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update product videos" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-videos' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete product videos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-videos' AND public.has_role(auth.uid(), 'admin'));

-- ===== first admin: only the store owner's email can claim it =====
CREATE OR REPLACE FUNCTION public.claim_first_admin(p_user_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('deshika_first_admin'));
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user_id AND lower(u.email) = 'deshikas24@gmail.com') THEN RETURN false; END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (p_user_id, 'admin');
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.claim_first_admin(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_first_admin(uuid) TO service_role;

-- ===== default settings and rebrand of stored text =====
INSERT INTO public.site_settings (key, value) VALUES ('support', '{"phone":"","whatsapp":"","facebookUrl":""}'::jsonb) ON CONFLICT (key) DO NOTHING;
INSERT INTO public.site_settings (key, value) VALUES ('homepage', '{"sections":[{"id":"hero","visible":true},{"id":"categories","visible":true},{"id":"featured","visible":true},{"id":"promos","visible":true},{"id":"newArrivals","visible":true},{"id":"bestSellers","visible":true},{"id":"trust","visible":true},{"id":"newsletter","visible":true},{"id":"offers","visible":false}]}'::jsonb)
ON CONFLICT (key) DO UPDATE SET value = jsonb_set(coalesce(public.site_settings.value, '{}'::jsonb), '{sections}', EXCLUDED.value->'sections');
UPDATE public.site_settings SET value = value || '{"insideDhaka":70,"outsideDhaka":130,"bkashNumber":"","nagadNumber":""}'::jsonb WHERE key = 'shipping';
UPDATE public.pages SET content = replace(content, 'Comfort Z', 'Deshika'), title = replace(title, 'Comfort Z', 'Deshika') WHERE content LIKE '%Comfort Z%' OR title LIKE '%Comfort Z%';