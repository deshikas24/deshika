import { useCallback, useState } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { catalogQuery, landingQuery, landingReviewsQuery } from "@/lib/catalog.queries";
import { catalogHead, type Variant } from "@/lib/catalog";
import { jsonLd, productJsonLd, SITE_URL } from "@/lib/seo";
import { normalizeHero, normalizeLandingSettings, normalizeProductShowcase } from "@/lib/landing";
import { CatalogError, CatalogNotFound } from "@/components/CatalogGrid";
import { LandingSections } from "@/components/LandingSections";
import { LandingStickyBar, RelatedProductsSection } from "@/components/LandingExtraBlocks";

export const Route = createFileRoute("/landing/$slug")({ staticData: { sitemap: false },
  loader: async ({ context, params }) => {
    const [page, catalog] = await Promise.all([context.queryClient.ensureQueryData(landingQuery(params.slug)), context.queryClient.ensureQueryData(catalogQuery)]);
    if (!page) throw notFound();
    await context.queryClient.ensureQueryData(landingReviewsQuery(page.id));
    const primaryProduct = page.product_id ? catalog.products.find((p) => p.id === page.product_id) : undefined;
    const categoryName = primaryProduct?.category_id ? catalog.categories.find((c) => c.id === primaryProduct.category_id)?.name : undefined;
    return { page, primaryProduct, categoryName };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return catalogHead(`/landing/${params.slug}`, "Page unavailable", "This Comfort Z page is not available.", { noindex: true });
    const { page, primaryProduct, categoryName } = loaderData;
    const settings = normalizeLandingSettings(page.settings_json);
    const hero = page.sections.find((s) => s.type === "hero");
    const spotlight = page.sections.find((s) => s.type === "product_showcase");
    const fallbackDesc = hero ? normalizeHero(hero.content).subtitle : spotlight ? normalizeProductShowcase(spotlight.content).mainDescription.slice(0, 160) : "";
    const title = settings.seoTitle || page.title;
    const description = settings.seoDescription || fallbackDesc || `${page.title} — special offer from Comfort Z.`;
    const image = settings.ogImage || primaryProduct?.images[0] || undefined;
    const head = catalogHead(`/landing/${page.slug}`, title, description, { image });
    if (!primaryProduct) return head;
    const ld = {
      ...productJsonLd(primaryProduct, categoryName),
      url: `${SITE_URL}/landing/${page.slug}`,
    };
    return { ...head, scripts: [jsonLd(ld)] };
  },
  errorComponent: CatalogError,
  notFoundComponent: CatalogNotFound,
  component: LandingPage,
});

function LandingPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(landingQuery(slug));
  const { data: catalog } = useSuspenseQuery(catalogQuery);
  const [selectedVariant, setSelectedVariant] = useState<Variant | undefined>(undefined);
  const [quantity, setQuantity] = useState(1);
  const handleSelection = useCallback((v: Variant | undefined, q: number) => {
    setSelectedVariant(v);
    setQuantity(q);
  }, []);

  if (!data) return <CatalogNotFound />;
  const settings = normalizeLandingSettings(data.settings_json);
  const primaryProduct = data.product_id ? catalog.products.find((p) => p.id === data.product_id) : undefined;
  const variants = primaryProduct ? catalog.variants.filter((v) => v.product_id === primaryProduct.id) : [];
  const activeVariant = selectedVariant ?? variants.find((v) => v.stock > 0) ?? variants[0];

  if (!data.sections.length && !settings.relatedProducts.enabled) {
    return <p className="py-20 text-center text-muted-foreground">This page has no content yet.</p>;
  }
  return (
    <div className={`w-full overflow-x-clip ${settings.showStickyBar && primaryProduct ? "pb-20 md:pb-0" : ""}`}>
      <LandingSections
        sections={data.sections}
        landingPageId={data.id}
        primaryProductId={data.product_id}
        settings={settings}
        onSelectionChange={handleSelection}
      />
      <RelatedProductsSection settings={settings.relatedProducts} primaryProduct={primaryProduct} />
      {settings.showStickyBar && primaryProduct && (
        <LandingStickyBar
          product={primaryProduct}
          variants={variants}
          selectedVariant={activeVariant}
          quantity={quantity}
          hasBottomNav={false}
        />
      )}
    </div>
  );
}
