ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS orders_deleted_at_idx ON public.orders (deleted_at) WHERE deleted_at IS NOT NULL;

DROP POLICY IF EXISTS "Customers read own orders" ON public.orders;
CREATE POLICY "Customers read own orders" ON public.orders FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND deleted_at IS NULL);

DROP POLICY IF EXISTS "Customers read own order items" ON public.order_items;
CREATE POLICY "Customers read own order items" ON public.order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_items.order_id AND o.user_id = auth.uid() AND o.deleted_at IS NULL));

CREATE OR REPLACE FUNCTION public.best_selling_product_ids(_limit integer DEFAULT 8)
 RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT oi.product_id
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  JOIN products p ON p.id = oi.product_id AND p.is_active
  WHERE NOT o.is_test AND o.deleted_at IS NULL AND o.status NOT IN ('cancelled', 'returned')
  GROUP BY oi.product_id
  ORDER BY sum(oi.quantity) DESC, oi.product_id
  LIMIT least(greatest(coalesce(_limit, 8), 1), 24)
$function$;

-- Permanently delete orders that are already in the recycle bin (admins only).
CREATE OR REPLACE FUNCTION public.admin_purge_orders(p_order_ids uuid[])
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only admins can permanently delete orders' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.orders WHERE id = ANY(p_order_ids) AND deleted_at IS NOT NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $function$;
REVOKE ALL ON FUNCTION public.admin_purge_orders(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_purge_orders(uuid[]) TO authenticated;