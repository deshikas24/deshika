import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Package, RotateCcw, Truck } from "lucide-react";
import { catalogQuery } from "@/lib/catalog.queries";
import { formatBDT, variantLabel, variantPrice, type Product, type Variant } from "@/lib/catalog";
import {
  BENEFIT_ICONS, normalizeDeliveryReturns, normalizeFaq, normalizeImageText, normalizeProductDetails, normalizeTrustPayment,
  pickRelatedProducts, safeHref, sectionBgClass, sectionMeta, type RelatedProductsSettings,
} from "@/lib/landing";
import { ProductCard } from "./ProductCard";
import { AddToCartButton } from "./AddToCartButton";
import { Button } from "./ui/button";

/** Separate structured blocks for overview, key features, specs, how to use, and what's included. */
export function ProductDetailsSection({ content }: { content: unknown }) {
  const c = normalizeProductDetails(content);
  const meta = sectionMeta(content);
  const features = c.features.map((s) => s.trim()).filter(Boolean);
  const specs = c.specs.filter((r) => r.label.trim() && r.value.trim());
  const included = c.whatsIncluded.map((s) => s.trim()).filter(Boolean);
  const hasAny = Boolean(c.overviewBody.trim() || features.length || specs.length || c.howToUse.trim() || included.length);
  if (!hasAny) return null;

  return (
    <section className={`${sectionBgClass(meta.background)} py-12 sm:py-16`}>
      <div className="mx-auto max-w-5xl space-y-8 px-4">
        {c.overviewBody.trim() && (
          <div className="rounded-2xl border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-bold text-foreground sm:text-2xl">{c.overviewTitle || "Product Overview"}</h2>
            <p className="mt-3 whitespace-pre-line break-words text-base leading-7 text-muted-foreground">{c.overviewBody}</p>
          </div>
        )}
        <div className="grid gap-6 md:grid-cols-2">
          {features.length > 0 && (
            <div className="rounded-2xl border bg-card p-6">
              <h3 className="text-lg font-bold text-foreground">{c.featuresTitle || "Key Features"}</h3>
              <ul className="mt-4 space-y-2.5">
                {features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm leading-6 text-foreground">
                    <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Check className="size-3.5" /></span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {included.length > 0 && (
            <div className="rounded-2xl border bg-card p-6">
              <h3 className="flex items-center gap-2 text-lg font-bold text-foreground">
                <Package className="size-5 text-primary" />{c.whatsIncludedTitle || "What's Included"}
              </h3>
              <ul className="mt-4 space-y-2">
                {included.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm leading-6 text-foreground">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {specs.length > 0 && (
          <div className="overflow-hidden rounded-2xl border bg-card">
            <h3 className="border-b px-6 py-4 text-lg font-bold text-foreground">{c.specsTitle || "Technical Specifications"}</h3>
            <dl className="divide-y">
              {specs.map((row, i) => (
                <div key={i} className="grid gap-1 px-6 py-3 text-sm sm:grid-cols-3 sm:gap-4">
                  <dt className="font-medium text-muted-foreground">{row.label}</dt>
                  <dd className="text-foreground sm:col-span-2">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {c.howToUse.trim() && (
          <div className="rounded-2xl border bg-card p-6 sm:p-8">
            <h3 className="text-lg font-bold text-foreground">{c.howToUseTitle || "How to Use"}</h3>
            <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-muted-foreground sm:text-base">{c.howToUse}</p>
          </div>
        )}
      </div>
    </section>
  );
}

/** Clean Image with Text section — image and text are always separate (stacked on mobile, side-by-side on desktop). */
export function ImageTextSection({ content }: { content: unknown }) {
  const c = normalizeImageText(content);
  const meta = sectionMeta(content);
  const href = safeHref(c.ctaLink);
  if (!c.image && !c.title && !c.body) return null;

  return (
    <section className={`${sectionBgClass(meta.background)} py-12 sm:py-16`}>
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 md:grid-cols-2 lg:gap-12">
        <div className={c.imagePosition === "right" ? "md:order-2" : ""}>
          {c.image ? (
            <div className="overflow-hidden rounded-2xl border bg-muted/30">
              <img src={c.image} alt={c.title || "Product detail"} className="aspect-[4/3] w-full object-contain p-3 sm:p-4" loading="lazy" />
            </div>
          ) : (
            <div className="grid aspect-[4/3] place-items-center rounded-2xl border border-dashed bg-muted/30 text-sm text-muted-foreground">Upload an image in Admin</div>
          )}
        </div>
        <div className="space-y-4">
          {c.badge && <span className="inline-block rounded-full bg-tint px-3 py-1 text-xs font-semibold text-primary">{c.badge}</span>}
          {c.title && <h2 className="text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">{c.title}</h2>}
          {c.body && <p className="whitespace-pre-line break-words text-base leading-7 text-muted-foreground">{c.body}</p>}
          {c.ctaText && href && (
            <div className="pt-2">
              <Button asChild size="lg" className="rounded-xl"><a href={href}>{c.ctaText}</a></Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Accessible accordion FAQ section. */
export function FaqSection({ content }: { content: unknown }) {
  const c = normalizeFaq(content);
  const meta = sectionMeta(content);
  const items = c.items.filter((x) => x.question.trim() && x.answer.trim());
  if (!items.length) return null;

  return (
    <section className={`${sectionBgClass(meta.background)} py-12 sm:py-16`}>
      <div className="mx-auto max-w-3xl px-4">
        {(c.title || c.subtitle) && (
          <div className="mb-8 text-center">
            {c.title && <h2 className="text-2xl font-extrabold text-foreground sm:text-3xl">{c.title}</h2>}
            {c.subtitle && <p className="mt-2 text-sm text-muted-foreground">{c.subtitle}</p>}
          </div>
        )}
        <div className="space-y-3">
          {items.map((item, i) => (
            <details key={i} className="group rounded-xl border bg-card">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-foreground sm:text-base">
                <span>{item.question}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <div className="border-t px-5 py-4 text-sm leading-7 text-muted-foreground whitespace-pre-line">{item.answer}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Delivery & Return/Refund Information cards. */
export function DeliveryReturnsSection({ content }: { content: unknown }) {
  const c = normalizeDeliveryReturns(content);
  const meta = sectionMeta(content);
  if (!c.deliveryBody.trim() && !c.returnsBody.trim()) return null;

  return (
    <section className={`${sectionBgClass(meta.background)} py-12 sm:py-16`}>
      <div className="mx-auto max-w-5xl px-4">
        {c.title && <h2 className="mb-8 text-center text-2xl font-extrabold text-foreground sm:text-3xl">{c.title}</h2>}
        <div className="grid gap-6 md:grid-cols-2">
          {c.deliveryBody.trim() && (
            <div className="rounded-2xl border bg-card p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-tint text-primary"><Truck className="size-5" /></span>
                <h3 className="text-lg font-bold text-foreground">{c.deliveryTitle}</h3>
              </div>
              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-muted-foreground">{c.deliveryBody}</p>
            </div>
          )}
          {c.returnsBody.trim() && (
            <div className="rounded-2xl border bg-card p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-tint text-primary"><RotateCcw className="size-5" /></span>
                <h3 className="text-lg font-bold text-foreground">{c.returnsTitle}</h3>
              </div>
              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-muted-foreground">{c.returnsBody}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Trust & Payment Assurance badges. */
export function TrustPaymentSection({ content }: { content: unknown }) {
  const c = normalizeTrustPayment(content);
  const meta = sectionMeta(content);
  const items = c.items.filter((x) => x.title.trim() || x.description.trim());
  if (!items.length) return null;

  return (
    <section className={`${sectionBgClass(meta.background)} py-12 sm:py-16`}>
      <div className="mx-auto max-w-6xl px-4">
        {(c.title || c.subtitle) && (
          <div className="mx-auto mb-8 max-w-2xl text-center">
            {c.title && <h2 className="text-2xl font-extrabold text-foreground sm:text-3xl">{c.title}</h2>}
            {c.subtitle && <p className="mt-2 text-sm text-muted-foreground">{c.subtitle}</p>}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item, i) => {
            const Icon = BENEFIT_ICONS[item.icon]!;
            return (
              <div key={i} className="rounded-2xl border bg-card p-5 text-center">
                <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-tint text-primary"><Icon className="size-5" /></span>
                <h3 className="mt-3 text-sm font-bold text-foreground">{item.title}</h3>
                {item.description && <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.description}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Optional Related Products section driven by Landing Page Settings (grid or carousel, hides gracefully if empty). */
export function RelatedProductsSection({ settings, primaryProduct }: { settings: RelatedProductsSettings; primaryProduct?: Product | undefined }) {
  const catalog = useQuery(catalogQuery).data;
  const railRef = useRef<HTMLDivElement>(null);
  if (!settings.enabled || !catalog) return null;
  const products = pickRelatedProducts(settings, catalog.products, primaryProduct);
  if (!products.length) return null;
  const catName = new Map(catalog.categories.map((x) => [x.id, x.name]));
  const scroll = (dir: -1 | 1) => railRef.current?.scrollBy({ left: dir * 280, behavior: "smooth" });

  return (
    <section className="border-t bg-muted/30 py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-6 flex items-center justify-between gap-3">
          <h2 className="text-2xl font-extrabold text-foreground sm:text-3xl">{settings.heading || "You May Also Like"}</h2>
          {settings.layout === "carousel" && products.length > 2 && (
            <div className="flex gap-1.5">
              <button type="button" onClick={() => scroll(-1)} aria-label="Scroll left" className="grid h-9 w-9 place-items-center rounded-full border bg-card hover:bg-muted"><ChevronLeft className="size-4" /></button>
              <button type="button" onClick={() => scroll(1)} aria-label="Scroll right" className="grid h-9 w-9 place-items-center rounded-full border bg-card hover:bg-muted"><ChevronRight className="size-4" /></button>
            </div>
          )}
        </div>
        {settings.layout === "carousel" ? (
          <div ref={railRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
            {products.map((p) => (
              <div key={p.id} className="w-[220px] shrink-0 snap-start sm:w-[250px]">
                <ProductCard product={p} category={p.category_id ? catName.get(p.category_id) : undefined} />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => <ProductCard key={p.id} product={p} category={p.category_id ? catName.get(p.category_id) : undefined} />)}
          </div>
        )}
      </div>
    </section>
  );
}

/** Optional mobile-only sticky purchase bar shown after scrolling past the hero purchase area. */
export function LandingStickyBar({ product, variants, selectedVariant, quantity, hasBottomNav }: {
  product: Product | undefined;
  variants: Variant[];
  selectedVariant: Variant | undefined;
  quantity: number;
  hasBottomNav: boolean;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 420);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!product || !visible) return null;
  const price = variantPrice(product, selectedVariant);
  const needsVariant = variants.length > 0;

  return (
    <div
      role="region"
      aria-label="Quick purchase"
      className={`fixed inset-x-0 z-30 border-t bg-background/95 px-3 py-2.5 shadow-lg backdrop-blur md:hidden ${
        hasBottomNav ? "bottom-[calc(4rem+env(safe-area-inset-bottom))]" : "bottom-0 pb-[calc(0.625rem+env(safe-area-inset-bottom))]"
      }`}
    >
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-extrabold leading-tight text-foreground">{formatBDT(price)}</p>
          <p className="truncate text-xs text-muted-foreground">
            {selectedVariant ? variantLabel(selectedVariant) : product.name}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AddToCartButton product={product} variant={selectedVariant} needsVariant={needsVariant} quantity={quantity} buyNow className="min-h-10 rounded-xl px-4 text-sm font-bold" />
        </div>
      </div>
    </div>
  );
}