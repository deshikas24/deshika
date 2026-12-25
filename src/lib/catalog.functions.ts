import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/types';
import type { Product, Category, Variant } from './catalog';
import { z } from 'zod';
import { publicSupabaseKey, publicSupabaseUrl } from '@/lib/supabase/public-env';
import { normalizeStorefront, STOREFRONT_KEY } from './site-settings';
import { normalizeShipping, SHIPPING_KEY } from './shipping';
import { normalizeTracking, TRACKING_KEY } from './tracking-settings';
import { normalizeSeo, SEO_KEY } from './seo';
import { normalizePromo, PROMO_KEY } from './promo';
import { normalizeHomepage, HOMEPAGE_KEY } from './homepage';

function publicClient() {
  const key = publicSupabaseKey();
  const url = publicSupabaseUrl();
  if (!key || !url) throw new Error('Store connection is unavailable.');
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(input instanceof Request ? input.headers : undefined);
      new Headers(init?.headers).forEach((value, name) => headers.set(name, value));
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
}

export const getCatalog = createServerFn({ method: 'GET' }).handler(async () => {
  const client = publicClient();
  const products: Product[] = [];
  const categories: Category[] = [];
  // Fetch every page so larger catalogs do not silently stop at 1,000 rows.
  for (let offset = 0; ; offset += 1000) {
    const result = await client.from('products').select('*').eq('is_active', true).order('created_at', { ascending: false }).order('id').range(offset, offset + 999);
    if (result.error) throw new Error('Products could not be loaded. Please try again.');
    products.push(...result.data);
    if (result.data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const result = await client.from('categories').select('*').order('sort_order').order('id').range(offset, offset + 999);
    if (result.error) throw new Error('Categories could not be loaded. Please try again.');
    categories.push(...result.data);
    if (result.data.length < 1000) break;
  }
  const variants: Variant[] = [];
  for (let offset = 0; ; offset += 1000) {
    const result = await client.from('product_variants').select('*').order('sort_order').order('id').range(offset, offset + 999);
    if (result.error) throw new Error('Products could not be loaded. Please try again.');
    variants.push(...result.data);
    if (result.data.length < 1000) break;
  }
  return { products, categories, variants };
});

/** Approved reviews only (RLS also enforces this); never exposes reviewer user IDs. */
export const getProductReviews = createServerFn({ method: 'GET' }).inputValidator(z.object({ productId: z.string().uuid() })).handler(async ({ data }) => {
  const { data: rows, error } = await publicClient().from('reviews').select('id, author_name, rating, comment, created_at').eq('product_id', data.productId).eq('is_approved', true).order('created_at', { ascending: false }).limit(200);
  if (error) return [];
  return rows;
});

/** Approved customer reviews for a landing page (RLS also enforces is_approved = true). */
export const getLandingReviews = createServerFn({ method: 'GET' }).inputValidator(z.object({ landingPageId: z.string().uuid() })).handler(async ({ data }) => {
  const { data: rows, error } = await publicClient().from('landing_reviews').select('id, author_name, rating, comment, created_at').eq('landing_page_id', data.landingPageId).eq('is_approved', true).order('created_at', { ascending: false }).limit(100);
  if (error) return [];
  return rows;
});

/** Submits a landing page review as pending (is_approved = false) until an admin approves it. */
export const submitLandingReview = createServerFn({ method: 'POST' })
  .inputValidator(z.object({
    landingPageId: z.string().uuid(),
    authorName: z.string().trim().min(2).max(60),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(5).max(1000),
  }))
  .handler(async ({ data }) => {
    const { error } = await publicClient().from('landing_reviews').insert({
      landing_page_id: data.landingPageId,
      author_name: data.authorName,
      rating: data.rating,
      comment: data.comment,
      is_approved: false,
    });
    if (error) return { ok: false as const };
    return { ok: true as const };
  });

export const getPublishedPages = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const { data } = await publicClient().from('pages').select('slug, title').eq('is_published', true).order('sort_order').order('title');
    return data ?? [];
  } catch { return []; }
});

export const getPage = createServerFn({ method: 'GET' }).inputValidator(z.object({ slug: z.string().max(80) })).handler(async ({ data }) => {
  const { data: row, error } = await publicClient().from('pages').select('slug, title, content, updated_at').eq('slug', data.slug).eq('is_published', true).maybeSingle();
  if (error) throw new Error('This page could not be loaded. Please try again.');
  return row;
});

/** Never throws: the shop falls back to the default look if settings can't be read. */
export const getStorefrontSettings = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const { data } = await publicClient().from('site_settings').select('value').eq('key', STOREFRONT_KEY).maybeSingle();
    return normalizeStorefront(data?.value);
  } catch {
    return normalizeStorefront(null);
  }
});

export const getShippingSettings = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const { data } = await publicClient().from('site_settings').select('value').eq('key', SHIPPING_KEY).maybeSingle();
    return normalizeShipping(data?.value);
  } catch {
    return normalizeShipping(null);
  }
});

export const getTrackingSettings = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const { data } = await publicClient().from('site_settings').select('value').eq('key', TRACKING_KEY).maybeSingle();
    return normalizeTracking(data?.value);
  } catch {
    return normalizeTracking(null);
  }
});

export const getSeoSettings = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const { data } = await publicClient().from('site_settings').select('value').eq('key', SEO_KEY).maybeSingle();
    return normalizeSeo(data?.value);
  } catch {
    return normalizeSeo(null);
  }
});

export const getPromoSettings = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const { data } = await publicClient().from('site_settings').select('value').eq('key', PROMO_KEY).maybeSingle();
    return normalizePromo(data?.value);
  } catch {
    return normalizePromo(null);
  }
});

/** Published landing page with its sections; null when missing or unpublished (RLS also hides drafts). */
export const getLandingPage = createServerFn({ method: 'GET' }).inputValidator(z.object({ slug: z.string().max(80) })).handler(async ({ data }) => {
  const client = publicClient();
  const { data: page, error } = await client.from('landing_pages').select('id, title, slug, product_id, settings_json, updated_at').eq('slug', data.slug).eq('is_published', true).maybeSingle();
  if (error) throw new Error('This page could not be loaded. Please try again.');
  if (!page) return null;
  const { data: sections, error: e2 } = await client.from('landing_page_sections').select('id, section_type, content_json, display_order').eq('landing_page_id', page.id).order('display_order').order('id');
  if (e2) throw new Error('This page could not be loaded. Please try again.');
  return { ...page, sections: sections.map((s) => ({ id: s.id, type: s.section_type, content: s.content_json })) };
});

export const getHomepageSettings = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const { data } = await publicClient().from('site_settings').select('value').eq('key', HOMEPAGE_KEY).maybeSingle();
    return normalizeHomepage(data?.value);
  } catch {
    return normalizeHomepage(null);
  }
});

export const getSupportSettings = createServerFn({ method: 'GET' }).handler(async () => {
  const { normalizeSupport, SUPPORT_KEY } = await import('./support');
  try {
    const { data } = await publicClient().from('site_settings').select('value').eq('key', SUPPORT_KEY).maybeSingle();
    return normalizeSupport(data?.value);
  } catch {
    return normalizeSupport(null);
  }
});

/** Sales ranking and approved-review stats. Runs with the server key; returns only ids, counts of reviews and averages. */
export const getProductStats = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    const { supabaseAdmin } = await import('@/lib/supabase/client.server');
    const [best, stats] = await Promise.all([
      supabaseAdmin.rpc('best_selling_product_ids', { _limit: 8 }),
      supabaseAdmin.rpc('product_review_stats'),
    ]);
    const ratings: Record<string, { count: number; avg: number }> = {};
    for (const r of stats.data ?? []) if (r.review_count > 0) ratings[r.product_id] = { count: r.review_count, avg: Number(r.avg_rating) };
    return { bestSellerIds: ((best.data ?? []) as string[]), ratings };
  } catch {
    return { bestSellerIds: [] as string[], ratings: {} as Record<string, { count: number; avg: number }> };
  }
});

export const subscribeNewsletter = createServerFn({ method: 'POST' }).inputValidator(z.object({ email: z.string().trim().email().max(254) })).handler(async ({ data }) => {
  const { error } = await publicClient().from('newsletter_subscribers').insert({ email: data.email.toLowerCase(), source: 'homepage' });
  if (error && error.code !== '23505') return { ok: false as const };
  return { ok: true as const };
});
