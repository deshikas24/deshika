DROP POLICY "Public read published landing pages" ON public.landing_pages;
CREATE POLICY "Public read published landing pages" ON public.landing_pages FOR SELECT TO anon, authenticated USING (is_published);
CREATE POLICY "Admins read landing pages" ON public.landing_pages FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY "Public read sections of published pages" ON public.landing_page_sections;
CREATE POLICY "Public read sections of published pages" ON public.landing_page_sections FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.landing_pages p WHERE p.id = landing_page_id AND p.is_published));
CREATE POLICY "Admins read sections" ON public.landing_page_sections FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));