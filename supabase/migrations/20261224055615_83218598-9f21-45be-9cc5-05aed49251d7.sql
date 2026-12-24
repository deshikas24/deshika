ALTER TABLE public.orders
  ADD COLUMN delivery_area text NOT NULL DEFAULT 'inside_dhaka' CHECK (delivery_area IN ('inside_dhaka','outside_dhaka')),
  ADD COLUMN shipping_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  ADD COLUMN transaction_id text CHECK (transaction_id IS NULL OR length(transaction_id) BETWEEN 4 AND 40);
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_method_check CHECK (payment_method IN ('cash_on_delivery','bkash','nagad'));

INSERT INTO public.site_settings(key, value) VALUES ('shipping', '{"insideDhaka":60,"outsideDhaka":120,"bkashNumber":"01897174887","nagadNumber":"01897174887"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.place_store_order(p_customer jsonb, p_items jsonb, p_checkout_key uuid, p_receipt_token uuid, p_user_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE v_order uuid; v_existing public.orders%ROWTYPE; v_item jsonb; v_product public.products%ROWTYPE; v_quantity integer; v_total numeric := 0; v_hash text;
 v_method text := p_customer->>'paymentMethod'; v_area text := p_customer->>'deliveryArea'; v_txn text := nullif(trim(coalesce(p_customer->>'transactionId','')),''); v_ship jsonb; v_fee numeric;
BEGIN
 IF p_checkout_key IS NULL OR p_receipt_token IS NULL OR p_customer IS NULL OR p_items IS NULL THEN RAISE EXCEPTION 'Invalid checkout'; END IF;
 IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 100 THEN RAISE EXCEPTION 'Invalid cart'; END IF;
 IF coalesce(length(trim(p_customer->>'name')),0) NOT BETWEEN 1 AND 100 OR coalesce(length(trim(p_customer->>'address')),0) NOT BETWEEN 5 AND 1000 OR coalesce(length(trim(p_customer->>'city')),0) NOT BETWEEN 1 AND 100 OR coalesce(p_customer->>'phone','') !~ '^(\+?880|0)1[3-9][0-9]{8}$' THEN RAISE EXCEPTION 'Invalid customer details'; END IF;
 IF v_method IS NULL OR v_method NOT IN ('cash_on_delivery','bkash','nagad') OR v_area IS NULL OR v_area NOT IN ('inside_dhaka','outside_dhaka') THEN RAISE EXCEPTION 'Invalid customer details'; END IF;
 IF v_method = 'cash_on_delivery' THEN v_txn := NULL;
 ELSIF v_txn IS NULL OR v_txn !~ '^[A-Za-z0-9]{4,40}$' THEN RAISE EXCEPTION 'Invalid transaction ID'; END IF;
 SELECT value INTO v_ship FROM public.site_settings WHERE key = 'shipping';
 v_fee := CASE WHEN v_area = 'inside_dhaka' THEN coalesce((v_ship->>'insideDhaka')::numeric, 60) ELSE coalesce((v_ship->>'outsideDhaka')::numeric, 120) END;
 IF v_fee < 0 THEN v_fee := 0; END IF;
 v_hash := encode(digest((p_customer::text || p_items::text || coalesce(p_user_id::text,'')), 'sha256'),'hex');
 PERFORM pg_advisory_xact_lock(hashtextextended(p_checkout_key::text, 0));
 SELECT * INTO v_existing FROM public.orders WHERE checkout_key = p_checkout_key;
 IF FOUND THEN
   IF v_existing.receipt_hash <> encode(digest(p_receipt_token::text,'sha256'),'hex') OR v_existing.payload_hash <> v_hash THEN RAISE EXCEPTION 'Checkout already used'; END IF;
   RETURN v_existing.id;
 END IF;
 IF (SELECT count(DISTINCT value->>'productId') FROM jsonb_array_elements(p_items)) <> jsonb_array_length(p_items) THEN RAISE EXCEPTION 'Duplicate cart items'; END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) ORDER BY value->>'productId' LOOP
   v_quantity := (v_item->>'quantity')::integer;
   IF v_quantity IS NULL OR v_quantity < 1 OR v_quantity > 999 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
   SELECT * INTO v_product FROM public.products WHERE id = (v_item->>'productId')::uuid FOR UPDATE;
   IF NOT FOUND OR NOT v_product.is_active OR v_product.stock < v_quantity OR v_product.price < 0 THEN RAISE EXCEPTION 'A product is unavailable or its stock has changed'; END IF;
   v_total := v_total + v_product.price * v_quantity;
 END LOOP;
 INSERT INTO public.orders(user_id,customer_name,phone,full_address,city,payment_method,delivery_area,shipping_fee,transaction_id,total,checkout_key,receipt_hash,payload_hash)
 VALUES(p_user_id,trim(p_customer->>'name'),p_customer->>'phone',trim(p_customer->>'address'),trim(p_customer->>'city'),v_method,v_area,v_fee,v_txn,v_total + v_fee,p_checkout_key,encode(digest(p_receipt_token::text,'sha256'),'hex'),v_hash) RETURNING id INTO v_order;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
   SELECT * INTO v_product FROM public.products WHERE id = (v_item->>'productId')::uuid;
   v_quantity := (v_item->>'quantity')::integer;
   INSERT INTO public.order_items(order_id,product_id,product_name,unit_price,quantity) VALUES(v_order,v_product.id,v_product.name,v_product.price,v_quantity);
   UPDATE public.products SET stock = stock - v_quantity WHERE id = v_product.id;
 END LOOP;
 RETURN v_order;
END; $$;
REVOKE ALL ON FUNCTION public.place_store_order(jsonb,jsonb,uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_store_order(jsonb,jsonb,uuid,uuid,uuid) TO service_role;

CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{3,30}$'),
  discount_type text NOT NULL CHECK (discount_type IN ('percentage','fixed')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0),
  min_order_amount numeric(12,2) CHECK (min_order_amount IS NULL OR min_order_amount >= 0),
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coupons_percentage_max CHECK (discount_type <> 'percentage' OR discount_value <= 100)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coupons TO authenticated;
GRANT ALL ON public.coupons TO service_role;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read coupons" ON public.coupons FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins insert coupons" ON public.coupons FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins update coupons" ON public.coupons FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete coupons" ON public.coupons FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER update_coupons_updated_at BEFORE UPDATE ON public.coupons FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.orders ADD COLUMN coupon_code text, ADD COLUMN discount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0);

CREATE OR REPLACE FUNCTION public.check_coupon(p_code text, p_subtotal numeric)
RETURNS TABLE(code text, discount numeric, error text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.coupons%ROWTYPE; v numeric;
BEGIN
  SELECT * INTO c FROM public.coupons WHERE coupons.code = upper(trim(coalesce(p_code,'')));
  IF NOT FOUND OR NOT c.is_active THEN RETURN QUERY SELECT NULL::text, 0::numeric, 'This coupon code is not valid.'; RETURN; END IF;
  IF c.expires_at IS NOT NULL AND c.expires_at <= now() THEN RETURN QUERY SELECT NULL::text, 0::numeric, 'This coupon has expired.'; RETURN; END IF;
  IF c.min_order_amount IS NOT NULL AND coalesce(p_subtotal,0) < c.min_order_amount THEN RETURN QUERY SELECT NULL::text, 0::numeric, 'Spend at least ' || c.min_order_amount::text || ' BDT to use this coupon.'; RETURN; END IF;
  v := CASE WHEN c.discount_type = 'percentage' THEN round(p_subtotal * c.discount_value / 100, 2) ELSE c.discount_value END;
  RETURN QUERY SELECT c.code, least(v, greatest(p_subtotal,0)), NULL::text;
END; $$;
REVOKE ALL ON FUNCTION public.check_coupon(text,numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_coupon(text,numeric) TO service_role;

CREATE OR REPLACE FUNCTION public.place_store_order(p_customer jsonb, p_items jsonb, p_checkout_key uuid, p_receipt_token uuid, p_user_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE v_order uuid; v_existing public.orders%ROWTYPE; v_item jsonb; v_product public.products%ROWTYPE; v_quantity integer; v_total numeric := 0; v_hash text;
 v_method text := p_customer->>'paymentMethod'; v_area text := p_customer->>'deliveryArea'; v_txn text := nullif(trim(coalesce(p_customer->>'transactionId','')),''); v_ship jsonb; v_fee numeric;
 v_coupon text := nullif(trim(coalesce(p_customer->>'couponCode','')),''); v_code text; v_discount numeric := 0; v_err text;
BEGIN
 IF p_checkout_key IS NULL OR p_receipt_token IS NULL OR p_customer IS NULL OR p_items IS NULL THEN RAISE EXCEPTION 'Invalid checkout'; END IF;
 IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 100 THEN RAISE EXCEPTION 'Invalid cart'; END IF;
 IF coalesce(length(trim(p_customer->>'name')),0) NOT BETWEEN 1 AND 100 OR coalesce(length(trim(p_customer->>'address')),0) NOT BETWEEN 5 AND 1000 OR coalesce(length(trim(p_customer->>'city')),0) NOT BETWEEN 1 AND 100 OR coalesce(p_customer->>'phone','') !~ '^(\+?880|0)1[3-9][0-9]{8}$' THEN RAISE EXCEPTION 'Invalid customer details'; END IF;
 IF v_method IS NULL OR v_method NOT IN ('cash_on_delivery','bkash','nagad') OR v_area IS NULL OR v_area NOT IN ('inside_dhaka','outside_dhaka') THEN RAISE EXCEPTION 'Invalid customer details'; END IF;
 IF v_method = 'cash_on_delivery' THEN v_txn := NULL;
 ELSIF v_txn IS NULL OR v_txn !~ '^[A-Za-z0-9]{4,40}$' THEN RAISE EXCEPTION 'Invalid transaction ID'; END IF;
 SELECT value INTO v_ship FROM public.site_settings WHERE key = 'shipping';
 v_fee := CASE WHEN v_area = 'inside_dhaka' THEN coalesce((v_ship->>'insideDhaka')::numeric, 60) ELSE coalesce((v_ship->>'outsideDhaka')::numeric, 120) END;
 IF v_fee < 0 THEN v_fee := 0; END IF;
 v_hash := encode(digest((p_customer::text || p_items::text || coalesce(p_user_id::text,'')), 'sha256'),'hex');
 PERFORM pg_advisory_xact_lock(hashtextextended(p_checkout_key::text, 0));
 SELECT * INTO v_existing FROM public.orders WHERE checkout_key = p_checkout_key;
 IF FOUND THEN
   IF v_existing.receipt_hash <> encode(digest(p_receipt_token::text,'sha256'),'hex') OR v_existing.payload_hash <> v_hash THEN RAISE EXCEPTION 'Checkout already used'; END IF;
   RETURN v_existing.id;
 END IF;
 IF (SELECT count(DISTINCT value->>'productId') FROM jsonb_array_elements(p_items)) <> jsonb_array_length(p_items) THEN RAISE EXCEPTION 'Duplicate cart items'; END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) ORDER BY value->>'productId' LOOP
   v_quantity := (v_item->>'quantity')::integer;
   IF v_quantity IS NULL OR v_quantity < 1 OR v_quantity > 999 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
   SELECT * INTO v_product FROM public.products WHERE id = (v_item->>'productId')::uuid FOR UPDATE;
   IF NOT FOUND OR NOT v_product.is_active OR v_product.stock < v_quantity OR v_product.price < 0 THEN RAISE EXCEPTION 'A product is unavailable or its stock has changed'; END IF;
   v_total := v_total + v_product.price * v_quantity;
 END LOOP;
 IF v_coupon IS NOT NULL THEN
   SELECT cc.code, cc.discount, cc.error INTO v_code, v_discount, v_err FROM public.check_coupon(v_coupon, v_total) cc;
   IF v_err IS NOT NULL THEN RAISE EXCEPTION 'Coupon invalid: %', v_err; END IF;
 END IF;
 INSERT INTO public.orders(user_id,customer_name,phone,full_address,city,payment_method,delivery_area,shipping_fee,transaction_id,coupon_code,discount,total,checkout_key,receipt_hash,payload_hash)
 VALUES(p_user_id,trim(p_customer->>'name'),p_customer->>'phone',trim(p_customer->>'address'),trim(p_customer->>'city'),v_method,v_area,v_fee,v_txn,v_code,v_discount,v_total - v_discount + v_fee,p_checkout_key,encode(digest(p_receipt_token::text,'sha256'),'hex'),v_hash) RETURNING id INTO v_order;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
   SELECT * INTO v_product FROM public.products WHERE id = (v_item->>'productId')::uuid;
   v_quantity := (v_item->>'quantity')::integer;
   INSERT INTO public.order_items(order_id,product_id,product_name,unit_price,quantity) VALUES(v_order,v_product.id,v_product.name,v_product.price,v_quantity);
   UPDATE public.products SET stock = stock - v_quantity WHERE id = v_product.id;
 END LOOP;
 RETURN v_order;
END; $$;
REVOKE ALL ON FUNCTION public.place_store_order(jsonb,jsonb,uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_store_order(jsonb,jsonb,uuid,uuid,uuid) TO service_role;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seo_title text CHECK (seo_title IS NULL OR char_length(seo_title) <= 70),
  ADD COLUMN IF NOT EXISTS seo_description text CHECK (seo_description IS NULL OR char_length(seo_description) <= 170);
INSERT INTO public.site_settings (key, value) VALUES ('seo', '{}'::jsonb) ON CONFLICT (key) DO NOTHING;

CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  size text, color text,
  price numeric(12,2) CHECK (price IS NULL OR price >= 0),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (coalesce(length(trim(size)),0) + coalesce(length(trim(color)),0) > 0),
  CHECK (size IS NULL OR length(size) <= 30), CHECK (color IS NULL OR length(color) <= 30)
);
CREATE INDEX product_variants_product_idx ON public.product_variants(product_id);
GRANT SELECT ON public.product_variants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_variants TO authenticated;
GRANT ALL ON public.product_variants TO service_role;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read variants" ON public.product_variants FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins insert variants" ON public.product_variants FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins update variants" ON public.product_variants FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete variants" ON public.product_variants FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER update_product_variants_updated_at BEFORE UPDATE ON public.product_variants FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.order_items ADD COLUMN variant_id uuid REFERENCES public.product_variants(id) ON DELETE SET NULL;

CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  author_name text NOT NULL CHECK (length(trim(author_name)) BETWEEN 1 AND 60),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL CHECK (length(trim(comment)) BETWEEN 1 AND 2000),
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, user_id)
);
CREATE INDEX reviews_product_idx ON public.reviews(product_id, is_approved);
GRANT SELECT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read approved reviews" ON public.reviews FOR SELECT TO anon, authenticated USING (is_approved);
CREATE POLICY "Authors read own reviews" ON public.reviews FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins read reviews" ON public.reviews FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Customers post own pending review" ON public.reviews FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND NOT is_approved);
CREATE POLICY "Admins update reviews" ON public.reviews FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete reviews" ON public.reviews FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 80),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 120),
  content text NOT NULL DEFAULT '' CHECK (length(content) <= 100000),
  is_published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pages TO authenticated;
GRANT ALL ON public.pages TO service_role;
ALTER TABLE public.pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read published pages" ON public.pages FOR SELECT TO anon, authenticated USING (is_published);
CREATE POLICY "Admins read pages" ON public.pages FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins insert pages" ON public.pages FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins update pages" ON public.pages FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admins delete pages" ON public.pages FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER update_pages_updated_at BEFORE UPDATE ON public.pages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.pages(slug,title,content,sort_order) VALUES
 ('return-policy','Return Policy','<h2>Returns</h2><p>If your item arrives damaged or is not what you ordered, contact us within 3 days of delivery and we will arrange an exchange or refund.</p><p>Please keep the item unused and in its original packaging.</p>',1),
 ('terms-of-service','Terms of Service','<h2>Ordering</h2><p>By placing an order with Comfort Z you agree to provide correct delivery details. Prices are in BDT and include VAT where applicable.</p><h2>Delivery</h2><p>Delivery charges are shown at checkout before you place your order.</p>',2);

CREATE OR REPLACE FUNCTION public.place_store_order(p_customer jsonb, p_items jsonb, p_checkout_key uuid, p_receipt_token uuid, p_user_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE v_order uuid; v_existing public.orders%ROWTYPE; v_item jsonb; v_product public.products%ROWTYPE; v_variant public.product_variants%ROWTYPE; v_vid uuid; v_has_variants boolean; v_quantity integer; v_total numeric := 0; v_hash text; v_price numeric; v_name text;
 v_method text := p_customer->>'paymentMethod'; v_area text := p_customer->>'deliveryArea'; v_txn text := nullif(trim(coalesce(p_customer->>'transactionId','')),''); v_ship jsonb; v_fee numeric;
 v_coupon text := nullif(trim(coalesce(p_customer->>'couponCode','')),''); v_code text; v_discount numeric := 0; v_err text;
BEGIN
 IF p_checkout_key IS NULL OR p_receipt_token IS NULL OR p_customer IS NULL OR p_items IS NULL THEN RAISE EXCEPTION 'Invalid checkout'; END IF;
 IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 100 THEN RAISE EXCEPTION 'Invalid cart'; END IF;
 IF coalesce(length(trim(p_customer->>'name')),0) NOT BETWEEN 1 AND 100 OR coalesce(length(trim(p_customer->>'address')),0) NOT BETWEEN 5 AND 1000 OR coalesce(length(trim(p_customer->>'city')),0) NOT BETWEEN 1 AND 100 OR coalesce(p_customer->>'phone','') !~ '^(\+?880|0)1[3-9][0-9]{8}$' THEN RAISE EXCEPTION 'Invalid customer details'; END IF;
 IF v_method IS NULL OR v_method NOT IN ('cash_on_delivery','bkash','nagad') OR v_area IS NULL OR v_area NOT IN ('inside_dhaka','outside_dhaka') THEN RAISE EXCEPTION 'Invalid customer details'; END IF;
 IF v_method = 'cash_on_delivery' THEN v_txn := NULL;
 ELSIF v_txn IS NULL OR v_txn !~ '^[A-Za-z0-9]{4,40}$' THEN RAISE EXCEPTION 'Invalid transaction ID'; END IF;
 SELECT value INTO v_ship FROM public.site_settings WHERE key = 'shipping';
 v_fee := CASE WHEN v_area = 'inside_dhaka' THEN coalesce((v_ship->>'insideDhaka')::numeric, 60) ELSE coalesce((v_ship->>'outsideDhaka')::numeric, 120) END;
 IF v_fee < 0 THEN v_fee := 0; END IF;
 v_hash := encode(digest((p_customer::text || p_items::text || coalesce(p_user_id::text,'')), 'sha256'),'hex');
 PERFORM pg_advisory_xact_lock(hashtextextended(p_checkout_key::text, 0));
 SELECT * INTO v_existing FROM public.orders WHERE checkout_key = p_checkout_key;
 IF FOUND THEN
   IF v_existing.receipt_hash <> encode(digest(p_receipt_token::text,'sha256'),'hex') OR v_existing.payload_hash <> v_hash THEN RAISE EXCEPTION 'Checkout already used'; END IF;
   RETURN v_existing.id;
 END IF;
 IF (SELECT count(DISTINCT (value->>'productId') || ':' || coalesce(value->>'variantId','')) FROM jsonb_array_elements(p_items)) <> jsonb_array_length(p_items) THEN RAISE EXCEPTION 'Duplicate cart items'; END IF;
 -- Validate and lock every product/variant first so price and stock are checked atomically.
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
 INSERT INTO public.orders(user_id,customer_name,phone,full_address,city,payment_method,delivery_area,shipping_fee,transaction_id,coupon_code,discount,total,checkout_key,receipt_hash,payload_hash)
 VALUES(p_user_id,trim(p_customer->>'name'),p_customer->>'phone',trim(p_customer->>'address'),trim(p_customer->>'city'),v_method,v_area,v_fee,v_txn,v_code,v_discount,v_total - v_discount + v_fee,p_checkout_key,encode(digest(p_receipt_token::text,'sha256'),'hex'),v_hash) RETURNING id INTO v_order;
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

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS flash_sale_end_time timestamptz;

CREATE TABLE public.wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);
GRANT SELECT, INSERT, DELETE ON public.wishlists TO authenticated;
GRANT ALL ON public.wishlists TO service_role;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own wishlist read" ON public.wishlists FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own wishlist add" ON public.wishlists FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own wishlist remove" ON public.wishlists FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.abandoned_carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  user_email text NOT NULL,
  cart_data jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_recovered boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.abandoned_carts TO authenticated;
GRANT ALL ON public.abandoned_carts TO service_role;
ALTER TABLE public.abandoned_carts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own cart read" ON public.abandoned_carts FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own cart insert" ON public.abandoned_carts FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND user_email = (auth.jwt() ->> 'email'));
CREATE POLICY "Own cart update" ON public.abandoned_carts FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND user_email = (auth.jwt() ->> 'email'));
CREATE POLICY "Admins delete carts" ON public.abandoned_carts FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER abandoned_carts_updated BEFORE UPDATE ON public.abandoned_carts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- mark carts recovered when the owner places an order
CREATE OR REPLACE FUNCTION public.mark_cart_recovered() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.user_id IS NOT NULL THEN
    UPDATE public.abandoned_carts SET is_recovered = true, cart_data = '[]'::jsonb WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.mark_cart_recovered() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER orders_mark_cart_recovered AFTER INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.mark_cart_recovered();

INSERT INTO public.site_settings (key, value) VALUES ('promo', '{}'::jsonb) ON CONFLICT (key) DO NOTHING;