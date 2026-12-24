import { createFileRoute, notFound } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { catalogQuery } from '@/lib/catalog.queries';
import { catalogHead, selectProducts } from '@/lib/catalog';
import { snippet } from '@/lib/seo';
import { CatalogGrid, CategoryNav, CatalogError, CatalogNotFound } from '@/components/CatalogGrid';

export const Route = createFileRoute('/category/$slug')({ staticData: { sitemap: true },
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(catalogQuery);
    const category = data.categories.find(c => c.slug === params.slug);
    if (!category) throw notFound();
    return category;
  },
  head: ({ loaderData, params }) => catalogHead(`/category/${params.slug}`, loaderData?.name ?? 'Category unavailable', snippet(loaderData?.description) || `Shop ${loaderData?.name ?? 'the Comfort Z'} collection at Comfort Z. Prices in BDT.`, { image: loaderData?.image_url, noindex: !loaderData }),
  errorComponent: CatalogError,
  notFoundComponent: CatalogNotFound,
  component: CategoryPage,
});
function CategoryPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(catalogQuery);
  const category = data.categories.find(c => c.slug === slug);
  if (!category) return <CatalogNotFound />;
  const products = selectProducts(data.products, category.id);
  return <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9"><p className="text-[11px] font-semibold uppercase tracking-wider text-primary">The Comfort Z collection</p><h1 className="mt-1.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{category.name}</h1>{category.description && <p className="mb-5 mt-2 max-w-2xl text-sm text-muted-foreground">{category.description}</p>}<CategoryNav categories={data.categories} current={slug} /><p className="my-4 text-xs text-muted-foreground">{products.length} products</p><CatalogGrid products={products} categories={data.categories} /></section>;
}