ALTER TABLE public.landing_page_sections
  DROP CONSTRAINT IF EXISTS landing_page_sections_section_type_check;

ALTER TABLE public.landing_page_sections
  ADD CONSTRAINT landing_page_sections_section_type_check
  CHECK (section_type = ANY (ARRAY[
    'hero'::text,
    'rich_text'::text,
    'product_grid'::text,
    'benefits'::text,
    'reviews'::text,
    'cta'::text,
    'product_showcase'::text,
    'problem_solution'::text,
    'video_showcase'::text
  ]));

CREATE TABLE public.landing_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  landing_page_id UUID NOT NULL REFERENCES public.landing_pages(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL CHECK (length(trim(author_name)) BETWEEN 2 AND 60),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL CHECK (length(trim(comment)) BETWEEN 5 AND 1000),
  is_approved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_landing_reviews_page_approved
  ON public.landing_reviews (landing_page_id, is_approved, created_at DESC);

GRANT SELECT, INSERT ON public.landing_reviews TO anon, authenticated;
GRANT UPDATE, DELETE ON public.landing_reviews TO authenticated;
GRANT ALL ON public.landing_reviews TO service_role;

ALTER TABLE public.landing_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read approved landing reviews"
  ON public.landing_reviews
  FOR SELECT
  TO anon, authenticated
  USING (is_approved = true);

CREATE POLICY "Anyone can submit pending landing reviews"
  ON public.landing_reviews
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (is_approved = false);

CREATE POLICY "Admins can view all landing reviews"
  ON public.landing_reviews
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update landing reviews"
  ON public.landing_reviews
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete landing reviews"
  ON public.landing_reviews
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_landing_reviews_updated_at
  BEFORE UPDATE ON public.landing_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();