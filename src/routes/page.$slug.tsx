import { createFileRoute, notFound } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { pageQuery } from '@/lib/catalog.queries';
import { catalogHead } from '@/lib/catalog';
import { snippet } from '@/lib/seo';
import { CatalogError, CatalogNotFound } from '@/components/CatalogGrid';

export const Route = createFileRoute('/page/$slug')({ staticData: { sitemap: true },
  loader: async ({ context, params }) => {
    const page = await context.queryClient.ensureQueryData(pageQuery(params.slug));
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData, params }) => loaderData
    ? catalogHead(`/page/${loaderData.slug}`, loaderData.title, snippet(loaderData.content.replace(/<[^>]+>/g, ' ')) || `${loaderData.title} for Comfort Z shoppers.`)
    : catalogHead(`/page/${params.slug}`, 'Page unavailable', 'This Comfort Z page is not available.', { noindex: true }),
  errorComponent: CatalogError,
  notFoundComponent: CatalogNotFound,
  component: CmsPage,
});

function CmsPage() {
  const { slug } = Route.useParams();
  const { data: page } = useSuspenseQuery(pageQuery(slug));
  if (!page) return <CatalogNotFound />;
  return <article className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
    <h1 className="text-3xl font-bold text-brand-deep sm:text-4xl">{page.title}</h1>
    <p className="mt-2 text-xs text-muted-foreground">Last updated {new Date(page.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
    {/* Content is cleaned to a small set of formatting tags when an admin saves it. */}
    <div className="cms-content mt-8 break-words text-sm sm:text-base" dangerouslySetInnerHTML={{ __html: page.content }} />
  </article>;
}
