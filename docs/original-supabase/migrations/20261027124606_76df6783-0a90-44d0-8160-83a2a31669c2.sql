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