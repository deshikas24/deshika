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