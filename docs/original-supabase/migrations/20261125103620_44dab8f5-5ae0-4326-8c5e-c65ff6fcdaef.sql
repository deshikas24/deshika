DROP POLICY IF EXISTS "Public can read approved landing reviews" ON public.landing_reviews;
DROP POLICY IF EXISTS "Admins can view all landing reviews" ON public.landing_reviews;

CREATE POLICY "Visitors can read approved landing reviews"
  ON public.landing_reviews
  FOR SELECT
  TO anon
  USING (is_approved = true);

CREATE POLICY "Signed-in users and admins can read landing reviews"
  ON public.landing_reviews
  FOR SELECT
  TO authenticated
  USING (is_approved = true OR public.has_role(auth.uid(), 'admin'));