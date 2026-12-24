import { selectProducts, type Product } from './catalog';

export const SHOP_SORTS = ['new', 'best', 'deals'] as const;
export type ShopSort = (typeof SHOP_SORTS)[number];
export const SHOP_SORT_TITLES: Record<ShopSort, string> = { new: 'New Arrivals', best: 'Best Sellers', deals: 'Deals' };

const newest = (a: Product, b: Product) => b.created_at.localeCompare(a.created_at) || a.slug.localeCompare(b.slug);
export const hasDeal = (p: Product) => p.compare_at_price != null && p.compare_at_price > p.price;
const dealPct = (p: Product) => (hasDeal(p) ? (p.compare_at_price! - p.price) / p.compare_at_price! : 0);

/**
 * Active products for a shop view. "best" puts products the shop marked as featured first,
 * because sales figures are private; "deals" keeps only discounted products, biggest discount first.
 */
export function shopListing(products: Product[], sort?: ShopSort): Product[] {
  const list = selectProducts(products);
  if (sort === 'new') return list.sort(newest);
  if (sort === 'best') return list.sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || newest(a, b));
  if (sort === 'deals') return list.filter(hasDeal).sort((a, b) => dealPct(b) - dealPct(a) || newest(a, b));
  return list;
}
