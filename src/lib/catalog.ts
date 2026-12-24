import type { Tables } from '@/lib/supabase/types';
import { pageHead } from './seo';

export type Product = Tables<'products'>;
export type Category = Tables<'categories'>;
export type Variant = Tables<'product_variants'>;
export const variantLabel = (v: Pick<Variant, 'size' | 'color'>) => [v.size?.trim(), v.color?.trim()].filter(Boolean).join(' / ');
export const variantPrice = (p: Pick<Product, 'price'>, v?: Pick<Variant, 'price'> | null) => v?.price ?? p.price;
export const variantsFor = (variants: Variant[], productId: string) => variants.filter(v => v.product_id === productId).sort((a, b) => a.sort_order - b.sort_order);
/** Stock shown for a product: its own stock, or the sum of its options when it has any. */
export const totalStock = (p: Pick<Product, 'id' | 'stock'>, variants: Variant[]) => { const vs = variants.filter(v => v.product_id === p.id); return vs.length ? vs.reduce((n, v) => n + v.stock, 0) : p.stock; };
export const averageRating = (ratings: number[]) => ratings.length ? Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length * 10) / 10 : 0;
export const formatBDT = (price: number) => new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', maximumFractionDigits: 0 }).format(price);
export const isInStock = (product: Pick<Product, 'stock'>) => product.stock > 0;
export function selectProducts(products: Product[], categoryId?: string) {
  return products.filter(p => p.is_active && (!categoryId || p.category_id === categoryId));
}
export function latestProducts(products: Product[]) {
  return selectProducts(products).sort((a, b) => b.created_at.localeCompare(a.created_at) || a.slug.localeCompare(b.slug)).slice(0, 8);
}
/** Products the merchant marked as featured (newest first); falls back to the newest products when none are featured. */
export function featuredProducts(products: Product[]) {
  const featured = selectProducts(products).filter(p => p.is_featured);
  return featured.length ? latestProducts(featured) : latestProducts(products);
}
/** Page title gets the store name appended; canonical/og:url point at the page itself. */
export function catalogHead(path: string, title: string, description: string, opts: { image?: string | null | undefined; noindex?: boolean | undefined } = {}) {
  return pageHead({ path, title: `${title} — Comfort Z`, description, image: opts.image, noindex: opts.noindex });
}