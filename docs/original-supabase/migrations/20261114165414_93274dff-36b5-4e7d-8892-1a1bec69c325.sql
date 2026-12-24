ALTER TABLE public.orders ADD COLUMN is_test boolean NOT NULL DEFAULT false;

CREATE SEQUENCE public.orders_order_number_seq START WITH 1001;
ALTER TABLE public.orders ADD COLUMN order_number bigint;
WITH numbered AS (
  SELECT id, row_number() OVER (ORDER BY created_at, id) AS rn FROM public.orders
)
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