DROP POLICY IF EXISTS "Public read products" ON public.products;
DROP POLICY IF EXISTS "Admins read all products" ON public.products;
CREATE POLICY "Public read products" ON public.products
  FOR SELECT TO anon
  USING (is_active = true);
CREATE POLICY "Signed-in read products" ON public.products
  FOR SELECT TO authenticated
  USING (is_active = true OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Public read variants" ON public.product_variants;
DROP POLICY IF EXISTS "Admins read all variants" ON public.product_variants;
CREATE POLICY "Public read variants" ON public.product_variants
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.products AS p
      WHERE p.id = product_variants.product_id
        AND p.is_active = true
    )
  );
CREATE POLICY "Signed-in read variants" ON public.product_variants
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.products AS p
      WHERE p.id = product_variants.product_id
        AND p.is_active = true
    )
    OR public.has_role(auth.uid(), 'admin')
  );

DROP POLICY IF EXISTS "Public read settings" ON public.site_settings;
DROP POLICY IF EXISTS "Admins read all settings" ON public.site_settings;
CREATE POLICY "Public read settings" ON public.site_settings
  FOR SELECT TO anon
  USING (key IN ('storefront', 'shipping', 'tracking', 'seo', 'promo', 'homepage', 'support'));
CREATE POLICY "Signed-in read settings" ON public.site_settings
  FOR SELECT TO authenticated
  USING (
    key IN ('storefront', 'shipping', 'tracking', 'seo', 'promo', 'homepage', 'support')
    OR public.has_role(auth.uid(), 'admin')
  );