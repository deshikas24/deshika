import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { catalogQuery } from "@/lib/catalog.queries";
import type { Variant } from "@/lib/catalog";
import { ProductCard } from "@/components/ProductCard";
import {
  BENEFIT_ICONS, DEFAULT_LANDING_SETTINGS, isSectionAllowedBySettings, normalizeBenefits, normalizeCta, normalizeHero,
  normalizeProductGrid, normalizeRichText, pickGridProducts, safeHref, sectionBgClass, sectionMeta,
  type LandingPageSettings,
} from "@/lib/landing";
import { LandingReviewsSection, ProblemSolutionSection, ProductShowcaseSection, VideoShowcaseSection } from "./LandingProductBlocks";
import { DeliveryReturnsSection, FaqSection, ImageTextSection, ProductDetailsSection, TrustPaymentSection } from "./LandingExtraBlocks";

export type LandingSection = { id: string; type: string; content: unknown };

export function LandingSections({
  sections, landingPageId, primaryProductId, settings = DEFAULT_LANDING_SETTINGS, preview = false, onSelectionChange,
}: {
  sections: LandingSection[];
  landingPageId?: string | undefined;
  primaryProductId?: string | null | undefined;
  settings?: LandingPageSettings;
  preview?: boolean;
  onSelectionChange?: ((variant: Variant | undefined, quantity: number) => void) | undefined;
}) {
  const visible = sections.filter((s) => sectionMeta(s.content).enabled && isSectionAllowedBySettings(s.type, settings));
  return <>{visible.map((s) => (
    <SectionView
      key={s.id}
      section={s}
      landingPageId={landingPageId}
      primaryProductId={primaryProductId}
      preview={preview}
      onSelectionChange={onSelectionChange}
    />
  ))}</>;
}

function SectionView({
  section, landingPageId, primaryProductId, preview, onSelectionChange,
}: {
  section: LandingSection;
  landingPageId?: string | undefined;
  primaryProductId?: string | null | undefined;
  preview: boolean;
  onSelectionChange?: ((variant: Variant | undefined, quantity: number) => void) | undefined;
}) {
  const meta = sectionMeta(section.content);
  if (section.type === "product_showcase") return <ProductShowcaseSection content={section.content} primaryProductId={primaryProductId} onSelectionChange={onSelectionChange} />;
  if (section.type === "problem_solution") return <ProblemSolutionSection content={section.content} />;
  if (section.type === "video_showcase") return <VideoShowcaseSection content={section.content} primaryProductId={primaryProductId} preview={preview} />;
  if (section.type === "product_details") return <ProductDetailsSection content={section.content} />;
  if (section.type === "image_text") return <ImageTextSection content={section.content} />;
  if (section.type === "faq") return <FaqSection content={section.content} />;
  if (section.type === "delivery_returns") return <DeliveryReturnsSection content={section.content} />;
  if (section.type === "trust_payment") return <TrustPaymentSection content={section.content} />;
  if (section.type === "hero") {
    const c = normalizeHero(section.content);
    const href = safeHref(c.ctaLink);
    if (!c.image && !c.title && !c.subtitle) return null;
    if (c.overlayMode && c.image) {
      return <section className="relative w-full overflow-hidden">
        <img src={c.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-foreground/55" />
        <div className="relative z-10 mx-auto flex min-h-[260px] max-w-4xl flex-col items-center justify-center px-4 py-14 text-center text-primary-foreground sm:min-h-[360px]">
          {c.title && <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">{c.title}</h1>}
          {c.subtitle && <p className="mt-3 max-w-2xl text-base opacity-90 sm:text-lg">{c.subtitle}</p>}
          {c.ctaText && href && <a href={href} className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-primary px-8 text-base font-bold text-primary-foreground shadow transition-colors hover:bg-primary-hover">{c.ctaText}</a>}
        </div>
      </section>;
    }
    // Default: separated image and text so product photos are never covered by text.
    return <section className={`${sectionBgClass(meta.background)} py-10 sm:py-14`}>
      <div className={`mx-auto max-w-6xl px-4 ${c.image ? "grid items-center gap-8 md:grid-cols-2 lg:gap-12" : "max-w-3xl text-center"}`}>
        {c.image && (
          <div className="overflow-hidden rounded-2xl border bg-muted/30">
            <img src={c.image} alt={c.title || "Featured"} className="aspect-[4/3] w-full object-contain p-3 sm:p-4" />
          </div>
        )}
        <div className={c.image ? "space-y-4" : "space-y-4 text-center"}>
          {c.title && <h1 className="text-3xl font-extrabold leading-tight text-foreground sm:text-4xl">{c.title}</h1>}
          {c.subtitle && <p className="text-base leading-7 text-muted-foreground sm:text-lg">{c.subtitle}</p>}
          {c.ctaText && href && <div className="pt-2"><a href={href} className="inline-flex min-h-12 items-center rounded-xl bg-primary px-8 text-base font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover">{c.ctaText}</a></div>}
        </div>
      </div>
    </section>;
  }
  if (section.type === "rich_text") {
    const c = normalizeRichText(section.content);
    if (!c.title.trim() && !c.body.trim()) return null;
    return <section className={`${sectionBgClass(meta.background)} py-10 sm:py-14`}>
      <div className="mx-auto max-w-3xl px-4">
        {c.title && <h2 className="text-2xl font-bold text-foreground sm:text-3xl">{c.title}</h2>}
        {c.body && <p className="mt-4 whitespace-pre-line break-words leading-7 text-muted-foreground">{c.body}</p>}
      </div>
    </section>;
  }
  if (section.type === "product_grid") return <GridView content={section.content} />;
  if (section.type === "benefits") {
    const c = normalizeBenefits(section.content);
    const items = c.items.filter((b) => b.title.trim() || b.description.trim());
    if (!items.length) return null;
    return <section className={`${sectionBgClass(meta.background)} py-12 sm:py-16`}><div className="mx-auto max-w-6xl px-4">
      {c.title && <h2 className="mb-8 text-center text-2xl font-extrabold text-foreground sm:text-3xl">{c.title}</h2>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map((b, i) => { const Icon = BENEFIT_ICONS[b.icon]!; return <div key={i} className="rounded-2xl border bg-card p-6 text-center shadow-card">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-tint text-primary"><Icon className="h-6 w-6" /></span>
        <h3 className="mt-3 font-bold">{b.title}</h3><p className="mt-1 text-sm text-muted-foreground">{b.description}</p></div>; })}</div>
    </div></section>;
  }
  if (section.type === "reviews") return <LandingReviewsSection content={section.content} landingPageId={landingPageId} />;
  if (section.type === "cta") {
    const c = normalizeCta(section.content);
    const href = safeHref(c.ctaLink);
    if (!c.title.trim() && !c.subtitle.trim()) return null;
    return <section className={`${sectionBgClass(meta.background)} px-4 py-10 sm:py-14`}><div className="mx-auto max-w-4xl rounded-2xl bg-gradient-deep px-6 py-10 text-center text-primary-foreground shadow-lg sm:py-14">
      {c.title && <h2 className="text-2xl font-extrabold sm:text-4xl">{c.title}</h2>}
      {c.subtitle && <p className="mx-auto mt-3 max-w-xl opacity-90">{c.subtitle}</p>}
      {c.ctaText && href && <a href={href} className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-card px-9 text-base font-bold text-primary shadow-lg transition hover:bg-tint">{c.ctaText}</a>}
    </div></section>;
  }
  return null;
}

function GridView({ content }: { content: unknown }) {
  const c = normalizeProductGrid(content);
  const meta = sectionMeta(content);
  const catalog = useQuery(catalogQuery).data;
  const railRef = useRef<HTMLDivElement>(null);
  if (!catalog) return null;
  const products = pickGridProducts(c, catalog.products.filter((p) => p.is_active));
  if (!products.length) return null;
  const catName = new Map(catalog.categories.map((x) => [x.id, x.name]));
  const scroll = (dir: -1 | 1) => railRef.current?.scrollBy({ left: dir * 280, behavior: "smooth" });
  return <section className={`${sectionBgClass(meta.background)} py-10 sm:py-14`}>
    <div className="mx-auto max-w-6xl px-4">
      <div className="mb-6 flex items-center justify-between gap-3">
        {c.title && <h2 className="text-2xl font-bold text-foreground sm:text-3xl">{c.title}</h2>}
        {c.layout === "carousel" && products.length > 2 && (
          <div className="flex gap-1.5">
            <button type="button" onClick={() => scroll(-1)} aria-label="Scroll left" className="grid h-9 w-9 place-items-center rounded-full border bg-card hover:bg-muted"><ChevronLeft className="size-4" /></button>
            <button type="button" onClick={() => scroll(1)} aria-label="Scroll right" className="grid h-9 w-9 place-items-center rounded-full border bg-card hover:bg-muted"><ChevronRight className="size-4" /></button>
          </div>
        )}
      </div>
      {c.layout === "carousel" ? (
        <div ref={railRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
          {products.map((p) => <div key={p.id} className="w-[220px] shrink-0 snap-start sm:w-[250px]"><ProductCard product={p} category={p.category_id ? catName.get(p.category_id) : undefined} /></div>)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">{products.map((p) => <ProductCard key={p.id} product={p} category={p.category_id ? catName.get(p.category_id) : undefined} />)}</div>
      )}
    </div>
  </section>;
}
