import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { catalogQuery } from '@/lib/catalog.queries';
import { catalogHead } from '@/lib/catalog';
import { SHOP_SORTS, SHOP_SORT_TITLES, shopListing } from '@/lib/shop-sort';
import { searchProducts } from '@/lib/search';
import { z } from 'zod';
import { CatalogGrid, CategoryNav, CatalogError, CatalogNotFound } from '@/components/CatalogGrid';

export const Route = createFileRoute('/shop')({ staticData: { sitemap: true },
  validateSearch: z.object({ q: z.string().max(100).optional(), sort: z.enum(SHOP_SORTS).optional().catch(undefined) }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: () => catalogHead('/shop', 'Shop', "Comfort Z — Bangladesh's online shop for smart gadgets, kitchen & home accessories, and baby products. Cash on Delivery available all over Bangladesh."),
  errorComponent: CatalogError,
  notFoundComponent: CatalogNotFound,
  component: Shop,
});
function Shop() {
  const { data } = useSuspenseQuery(catalogQuery);
  const { q, sort } = Route.useSearch();
  const term = q?.trim() ?? '';
  const products = term.length >= 2 ? searchProducts(data.products, data.categories, term) : shopListing(data.products, sort);
  return <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9"><p className="text-[11px] font-semibold uppercase tracking-wider text-primary">The Comfort Z collection</p><div className="mb-5 mt-1.5 flex items-baseline justify-between gap-4"><h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{term.length >= 2 ? `Results for “${term}”` : sort ? SHOP_SORT_TITLES[sort] : 'Shop smart gadgets & home essentials'}</h1><span className="shrink-0 text-xs text-muted-foreground">{products.length} products</span></div><CategoryNav categories={data.categories} /><div className="mt-6"><CatalogGrid products={products} categories={data.categories} /></div></section>;
}