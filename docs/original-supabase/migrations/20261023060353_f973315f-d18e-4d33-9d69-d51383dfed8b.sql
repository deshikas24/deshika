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