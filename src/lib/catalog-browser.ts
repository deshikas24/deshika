import { supabase } from '@/lib/supabase/client';
import type { Product, Category, Variant } from './catalog';
import { normalizeStorefront } from './site-settings';
import { normalizeShipping } from './shipping';
import { normalizeTracking } from './tracking-settings';
import { normalizeSeo } from './seo';
import { normalizePromo } from './promo';
import { normalizeHomepage } from './homepage';
import { normalizeSupport } from './support';

// These functions are called only by the browser branch of catalog-access.
export async function readBrowserCatalog() {
  const products: Product[] = [];
  const categories: Category[] = [];
  const variants: Variant[] = [];
  for (let offset = 0; ; offset += 1000) {
    const result = await supabase.from('products').select('*').eq('is_active', true).order('created_at', { ascending: false }).order('id').range(offset, offset + 999);
    if (result.error) throw new Error('Products could not be loaded. Please try again.');
    products.push(...result.data);
    if (result.data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const result = await supabase.from('categories').select('*').eq('is_active', true).order('sort_order').order('id').range(offset, offset + 999);
    if (result.error) throw new Error('Categories could not be loaded. Please try again.');
    categories.push(...result.data);
    if (result.data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const result = await supabase.from('product_variants').select('*').order('sort_order').order('id').range(offset, offset + 999);
    if (result.error) throw new Error('Products could not be loaded. Please try again.');
    // Admin sessions can read hidden variants under RLS; never show them in the public catalog.
    variants.push(...result.data.filter(v => products.some(p => p.id === v.product_id)));
    if (result.data.length < 1000) break;
  }
  return { products, categories, variants };
}

export const PUBLIC_SETTINGS_NORMALIZERS = {
  storefront: normalizeStorefront,
  shipping: normalizeShipping,
  tracking: normalizeTracking,
  seo: normalizeSeo,
  promo: normalizePromo,
  homepage: normalizeHomepage,
  support: normalizeSupport,
};

export async function readBrowserSetting<K extends keyof typeof PUBLIC_SETTINGS_NORMALIZERS>(key: K) {
  const { data, error } = await supabase.from('site_settings').select('value').eq('key', key).maybeSingle();
  if (error) throw new Error('Store settings could not be loaded. Please try again.');
  return PUBLIC_SETTINGS_NORMALIZERS[key](data?.value) as ReturnType<(typeof PUBLIC_SETTINGS_NORMALIZERS)[K]>;
}