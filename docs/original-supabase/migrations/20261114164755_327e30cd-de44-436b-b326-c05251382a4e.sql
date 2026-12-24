INSERT INTO public.categories (name, slug, sort_order, is_active, show_on_homepage) VALUES
 ('Gadgets','gadgets',4,true,true),
 ('Lifestyle','lifestyle',5,true,true),
 ('Kitchen Accessories','kitchen-accessories',6,true,true),
 ('Home Accessories','home-accessories',7,true,true),
 ('Baby & Kids','baby-kids',8,true,true)
ON CONFLICT (slug) DO NOTHING;

UPDATE public.products
SET name = 'V16-in-1 Multifunctional Vegetable Chopper & Mandoline Slicer Professional Kit',
    category_id = (SELECT id FROM public.categories WHERE slug = 'kitchen-accessories')
WHERE id = 'b47dc039-7b7d-44ad-9f01-80809d7c4918';

UPDATE public.products
SET name = 'Awei P11K 10000mAh PD 22.5W Power Bank',
    category_id = (SELECT id FROM public.categories WHERE slug = 'gadgets'),
    description = E'Awei P11K একটি স্টাইলিশ ও নির্ভরযোগ্য পাওয়ার ব্যাংক, যা সারাদিন আপনার ফোন চালু রাখতে সাহায্য করে।\n\n• ১০০০০mAh ক্যাপাসিটি — স্মার্টফোন একাধিকবার ফুল চার্জ করা যায়\n• PD 22.5W ফাস্ট চার্জিং — অল্প সময়ে দ্রুত চার্জ\n• আকর্ষণীয় ট্রান্সপারেন্ট ডিজাইন\n• ৬ মাসের ওয়ারেন্টি\n\nভ্রমণ, অফিস কিংবা প্রতিদিনের ব্যবহারের জন্য একটি পারফেক্ট সঙ্গী।'
WHERE id = '19fbbfe9-8def-46d5-98b7-fa0b6bc4d420';

UPDATE public.site_settings
SET value = COALESCE(value, '{}'::jsonb) || jsonb_build_object('homeDescription', 'Comfort Z — Bangladesh''s online shop for smart gadgets, kitchen & home accessories, and baby products. Cash on Delivery available all over Bangladesh.')
WHERE key = 'seo';