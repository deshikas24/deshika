CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql SET search_path = public;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text, phone text, address text, city text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own profile read" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN INSERT INTO public.profiles (id, full_name) VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name'); RETURN NEW; END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL, slug text NOT NULL UNIQUE, description text, image_url text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read categories" ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE TRIGGER categories_updated BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  name text NOT NULL, slug text NOT NULL UNIQUE, description text,
  price numeric(12,2) NOT NULL DEFAULT 0, compare_at_price numeric(12,2),
  stock int NOT NULL DEFAULT 0, images text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true, is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.products TO anon, authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read products" ON public.products FOR SELECT TO anon, authenticated USING (true);
CREATE TRIGGER products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.site_settings (
  key text PRIMARY KEY, value jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read settings" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
CREATE TRIGGER settings_updated BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

INSERT INTO public.categories (name,slug,description,sort_order) VALUES
('Everyday Wear','everyday-wear','Easy pieces for everyday comfort.',1),
('Home & Living','home-living','Thoughtful essentials for your space.',2),
('Accessories','accessories','The finishing touches for every day.',3)
ON CONFLICT (slug) DO NOTHING;
INSERT INTO public.products (category_id,name,slug,description,price,compare_at_price,stock,images,is_active,is_featured) VALUES
((SELECT id FROM public.categories WHERE slug='everyday-wear'),'Everyday Cotton Tee','everyday-cotton-tee','A soft cotton tee with a relaxed silhouette. An effortless staple for slow mornings and busy afternoons. Sample product for storefront testing.',690,850,24,ARRAY['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1000&q=85'],true,true),
((SELECT id FROM public.categories WHERE slug='everyday-wear'),'Relaxed Essential Hoodie','relaxed-essential-hoodie','A cozy layer with an easy fit and a soft finish. Made for cool evenings and relaxed weekends. Sample product for storefront testing.',1890,2200,12,ARRAY['https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=1000&q=85'],true,true),
((SELECT id FROM public.categories WHERE slug='everyday-wear'),'Everyday Sneakers','everyday-sneakers','Clean, casual sneakers to pair with your everyday wardrobe. A versatile finishing touch for days on the move. Sample product for storefront testing.',2490,NULL,9,ARRAY['https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=1000&q=85','https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1000&q=85'],true,true),
((SELECT id FROM public.categories WHERE slug='home-living'),'Everyday Ceramic Mug','everyday-ceramic-mug','A simple ceramic mug for your morning tea or coffee. A little everyday ritual, made more comfortable. Sample product for storefront testing.',450,NULL,32,ARRAY['https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=1000&q=85'],true,true),
((SELECT id FROM public.categories WHERE slug='home-living'),'Soft Accent Cushion','soft-accent-cushion','An inviting accent for a favorite chair or sofa. Add a soft touch to your space with this everyday cushion. Sample product for storefront testing.',790,990,18,ARRAY['https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=1000&q=85'],true,true),
((SELECT id FROM public.categories WHERE slug='accessories'),'City Carry Backpack','city-carry-backpack','A practical everyday backpack for work, study, and short adventures. Keep the essentials close, wherever the day takes you. Sample product for storefront testing.',1590,1890,14,ARRAY['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1000&q=85'],true,true),
((SELECT id FROM public.categories WHERE slug='accessories'),'Classic Everyday Watch','classic-everyday-watch','A timeless watch with a minimal dial and easy everyday styling. Sample product for storefront testing.',2190,NULL,0,ARRAY['https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=1000&q=85'],true,true),
((SELECT id FROM public.categories WHERE slug='accessories'),'Weekend Sunglasses','weekend-sunglasses','A classic pair of sunglasses for sunny afternoons and weekend outings. Sample product for storefront testing.',590,750,20,ARRAY['https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=1000&q=85'],true,true)
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE public.orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, customer_name text NOT NULL, phone text NOT NULL, full_address text NOT NULL, city text NOT NULL,
 payment_method text NOT NULL DEFAULT 'cash_on_delivery', status text NOT NULL DEFAULT 'pending', total numeric(12,2) NOT NULL,
 checkout_key uuid NOT NULL UNIQUE, receipt_hash text NOT NULL, payload_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers read own orders" ON public.orders FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE TRIGGER orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TABLE public.order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 product_id uuid REFERENCES public.products(id) ON DELETE SET NULL, product_name text NOT NULL, unit_price numeric(12,2) NOT NULL, quantity integer NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers read own order items" ON public.order_items FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()));
CREATE TRIGGER order_items_updated_at BEFORE UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX order_items_order_idx ON public.order_items(order_id);
CREATE INDEX orders_user_idx ON public.orders(user_id);
CREATE OR REPLACE FUNCTION public.place_store_order(p_customer jsonb, p_items jsonb, p_checkout_key uuid, p_receipt_token uuid, p_user_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE v_order uuid; v_existing public.orders%ROWTYPE; v_item jsonb; v_product public.products%ROWTYPE; v_quantity integer; v_total numeric := 0; v_hash text;
BEGIN
 IF p_checkout_key IS NULL OR p_receipt_token IS NULL OR p_customer IS NULL OR p_items IS NULL THEN RAISE EXCEPTION 'Invalid checkout'; END IF;
 IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 100 THEN RAISE EXCEPTION 'Invalid cart'; END IF;
 IF coalesce(length(trim(p_customer->>'name')),0) NOT BETWEEN 1 AND 100 OR coalesce(length(trim(p_customer->>'address')),0) NOT BETWEEN 5 AND 1000 OR coalesce(length(trim(p_customer->>'city')),0) NOT BETWEEN 1 AND 100 OR coalesce(p_customer->>'phone','') !~ '^(\+?880|0)1[3-9][0-9]{8}$' OR p_customer->>'paymentMethod' IS DISTINCT FROM 'cash_on_delivery' THEN RAISE EXCEPTION 'Invalid customer details'; END IF;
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
 INSERT INTO public.orders(user_id,customer_name,phone,full_address,city,payment_method,total,checkout_key,receipt_hash,payload_hash)
 VALUES(p_user_id,trim(p_customer->>'name'),p_customer->>'phone',trim(p_customer->>'address'),trim(p_customer->>'city'),'cash_on_delivery',v_total,p_checkout_key,encode(digest(p_receipt_token::text,'sha256'),'hex'),v_hash) RETURNING id INTO v_order;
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
CREATE OR REPLACE FUNCTION public.read_store_receipt(p_order_id uuid, p_receipt_token uuid)
RETURNS TABLE(order_id uuid, total numeric, payment_method text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, extensions AS $$
 SELECT id,total,payment_method,status FROM public.orders WHERE id=p_order_id AND receipt_hash=encode(digest(p_receipt_token::text,'sha256'),'hex');
$$;
REVOKE ALL ON FUNCTION public.read_store_receipt(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_store_receipt(uuid,uuid) TO service_role;

CREATE TYPE public.app_role AS ENUM ('admin');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_setup_open()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
$$;
REVOKE EXECUTE ON FUNCTION public.admin_setup_open() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_setup_open() TO service_role;

CREATE OR REPLACE FUNCTION public.claim_first_admin(p_user_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('comfortz_first_admin'));
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN RETURN false; END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (p_user_id, 'admin');
  RETURN true;
END; $$;
REVOKE EXECUTE ON FUNCTION public.claim_first_admin(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_first_admin(uuid) TO service_role;

ALTER TABLE public.orders ADD CONSTRAINT orders_status_valid CHECK (status IN ('pending','confirmed','shipped','delivered','cancelled'));
GRANT UPDATE (status) ON public.orders TO authenticated;
CREATE POLICY "Admins read all orders" ON public.orders FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update orders" ON public.orders FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins read all order items" ON public.order_items FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;

CREATE POLICY "Admins insert products" ON public.products FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update products" ON public.products FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete products" ON public.products FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins read product images" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins upload product images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update product images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin')) WITH CHECK (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete product images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'product-images' AND public.has_role(auth.uid(), 'admin'));

GRANT INSERT, UPDATE ON public.site_settings TO authenticated;
CREATE POLICY "Admins insert settings" ON public.site_settings FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update settings" ON public.site_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.site_settings (key, value) VALUES ('storefront', '{}'::jsonb) ON CONFLICT (key) DO NOTHING;