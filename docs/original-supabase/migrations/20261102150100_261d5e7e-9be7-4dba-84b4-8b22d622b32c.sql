ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (payment_fee >= 0), ADD COLUMN IF NOT EXISTS sender_number text;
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