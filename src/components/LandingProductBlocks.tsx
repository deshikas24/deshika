import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Minus, PlayCircle, Plus, Sparkles, Star } from "lucide-react";
import { catalogQuery, landingReviewsQuery } from "@/lib/catalog.queries";
import { submitLandingReview } from "@/lib/catalog.functions";
import { formatBDT, variantLabel, variantPrice, type Product, type Variant } from "@/lib/catalog";
import {
  normalizeProblemSolution, normalizeProductShowcase, normalizeReviews, normalizeVideoShowcase, safeHref,
  sectionBgClass, sectionMeta, videoEmbedUrl,
} from "@/lib/landing";
import { AddToCartButton } from "./AddToCartButton";
import { Button } from "./ui/button";
import { LandingProductGallery } from "./LandingProductGallery";
import { validateReview } from "@/lib/reviews";

function VariantPicker({ variants, selected, onSelect }: { variants: Variant[]; selected: Variant | undefined; onSelect: (v: Variant) => void }) {
  if (!variants.length) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Choose option</p>
      <div className="flex flex-wrap gap-2">
        {variants.map((v) => {
          const active = selected?.id === v.id;
          return (
            <button key={v.id} type="button" onClick={() => onSelect(v)} disabled={v.stock < 1}
              className={`min-h-10 rounded-xl border px-3.5 text-sm font-medium transition ${active ? "border-royal bg-tint text-brand-deep ring-1 ring-royal" : "bg-card text-foreground hover:border-royal/60"} disabled:opacity-40`}>
              {variantLabel(v)}
            </button>
          );
        })}
      </div>
      {!selected && <p className="text-xs text-destructive">Please select an option to continue.</p>}
    </div>
  );
}

function ProductActions({
  product, variants, addLabel, buyLabel, fallbackLink, showQuantity = false, onSelectionChange,
}: {
  product: Product | undefined;
  variants: Variant[];
  addLabel: string;
  buyLabel: string;
  fallbackLink: string;
  showQuantity?: boolean;
  onSelectionChange?: ((variant: Variant | undefined, quantity: number) => void) | undefined;
}) {
  const [chosenId, setChosenId] = useState<string>(() => variants.find((v) => v.stock > 0)?.id ?? variants[0]?.id ?? "");
  const [qty, setQty] = useState(1);
  const selected = variants.find((v) => v.id === chosenId);
  const stock = selected ? selected.stock : (product?.stock ?? 0);
  const maxQty = Math.max(1, Math.min(stock, 99));
  const safeQty = Math.min(qty, maxQty);

  useEffect(() => {
    if (variants.length && !variants.some((v) => v.id === chosenId)) {
      setChosenId(variants.find((v) => v.stock > 0)?.id ?? variants[0]?.id ?? "");
    }
  }, [variants, chosenId]);

  useEffect(() => {
    onSelectionChange?.(selected, safeQty);
  }, [selected, safeQty, onSelectionChange]);

  const href = safeHref(fallbackLink);
  if (!product) {
    return href ? (
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="buy" size="lg" className="min-h-12 flex-1 rounded-xl text-base font-bold sm:flex-none sm:px-8"><a href={href}>{buyLabel}</a></Button>
      </div>
    ) : null;
  }
  return (
    <div className="space-y-4">
      <VariantPicker variants={variants} selected={selected} onSelect={(v) => setChosenId(v.id)} />
      {showQuantity && stock > 0 && (
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quantity</span>
          <div className="inline-flex items-center rounded-xl border bg-card">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={safeQty <= 1} aria-label="Decrease quantity"
              className="grid h-10 w-10 place-items-center text-foreground hover:bg-muted disabled:opacity-40"><Minus className="size-4" /></button>
            <span className="min-w-10 text-center text-sm font-semibold" aria-live="polite">{safeQty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={safeQty >= maxQty} aria-label="Increase quantity"
              className="grid h-10 w-10 place-items-center text-foreground hover:bg-muted disabled:opacity-40"><Plus className="size-4" /></button>
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <AddToCartButton product={product} variant={selected} needsVariant={variants.length > 0} quantity={safeQty} addLabel={addLabel} className="min-h-12 w-full rounded-xl text-base font-bold" />
        <AddToCartButton product={product} variant={selected} needsVariant={variants.length > 0} quantity={safeQty} buyNow buyLabel={buyLabel} className="min-h-12 w-full rounded-xl text-base font-bold" />
      </div>
    </div>
  );
}

/** Premium Product Hero: clean image gallery separate from product details, real price/stock/variants/quantity. */
export function ProductShowcaseSection({
  content, primaryProductId, onSelectionChange,
}: {
  content: unknown;
  primaryProductId?: string | null | undefined;
  onSelectionChange?: ((variant: Variant | undefined, quantity: number) => void) | undefined;
}) {
  const c = normalizeProductShowcase(content);
  const meta = sectionMeta(content);
  const catalog = useQuery(catalogQuery).data;
  const productId = c.productId || primaryProductId || "";
  const product = catalog?.products.find((p) => p.id === productId);
  const variants = product ? (catalog?.variants.filter((v) => v.product_id === product.id) ?? []) : [];
  const [selectedVariant, setSelectedVariant] = useState<Variant | undefined>(() => variants.find((v) => v.stock > 0) ?? variants[0]);
  const images = Array.from(new Set([c.image, ...c.extraImages, ...(product?.images ?? [])].filter(Boolean)));
  const title = c.title || product?.name || "";
  const description = c.mainDescription || product?.description || "";
  const activeVariant = selectedVariant && variants.some((v) => v.id === selectedVariant.id) ? selectedVariant : variants[0];
  const price = product ? variantPrice(product, activeVariant) : null;
  const stock = activeVariant ? activeVariant.stock : (product?.stock ?? 0);
  const off = product && price !== null && product.compare_at_price && product.compare_at_price > price
    ? Math.round(((product.compare_at_price - price) / product.compare_at_price) * 100)
    : 0;

  const infoBlock = (
    <div className={`space-y-5 ${c.layout === "centered" ? "mx-auto max-w-2xl text-center" : ""}`}>
      {(c.badge || off > 0 || product) && (
        <div className={`flex flex-wrap items-center gap-2 ${c.layout === "centered" ? "justify-center" : ""}`}>
          {c.badge && <span className="inline-flex items-center gap-1 rounded-full bg-tint px-3 py-1 text-xs font-bold text-primary"><Sparkles className="size-3.5" />{c.badge}</span>}
          {off > 0 && <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-bold text-destructive">Save {off}%</span>}
          {product && (
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${stock > 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
              {stock > 5 ? "In Stock" : stock > 0 ? `Only ${stock} left` : "Out of Stock"}
            </span>
          )}
        </div>
      )}
      {title && <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-foreground sm:text-4xl">{title}</h1>}
      {price !== null && (
        <div className={`flex flex-wrap items-baseline gap-3 ${c.layout === "centered" ? "justify-center" : ""}`}>
          <span className="text-3xl font-extrabold text-primary">{formatBDT(price)}</span>
          {product?.compare_at_price && product.compare_at_price > price && (
            <span className="text-base text-muted-foreground line-through">{formatBDT(product.compare_at_price)}</span>
          )}
        </div>
      )}
      {description && <p className="whitespace-pre-line break-words text-base leading-7 text-muted-foreground">{description}</p>}
      {c.subDescription && <div className="rounded-xl border bg-muted/40 p-4 text-left text-sm leading-6 text-foreground whitespace-pre-line">{c.subDescription}</div>}
      <div className="pt-1 text-left">
        <ProductActions
          product={product}
          variants={variants}
          addLabel={c.addToCartLabel}
          buyLabel={c.buyNowLabel}
          fallbackLink={c.fallbackLink}
          showQuantity
          onSelectionChange={(v, q) => { setSelectedVariant(v); onSelectionChange?.(v, q); }}
        />
      </div>
    </div>
  );

  return (
    <section className={`${sectionBgClass(meta.background)} py-8 sm:py-14`}>
      <div className={`mx-auto px-4 ${c.layout === "split" ? "max-w-6xl" : "max-w-3xl"}`}>
        {c.layout === "split" ? (
          <div className="grid items-start gap-8 md:grid-cols-2 lg:gap-12">
            <LandingProductGallery images={images} alt={title || "Product"} />
            {infoBlock}
          </div>
        ) : (
          <div className="space-y-8">
            <div className={c.layout === "centered" ? "mx-auto max-w-xl" : ""}>
              <LandingProductGallery images={images} alt={title || "Product"} />
            </div>
            {infoBlock}
          </div>
        )}
      </div>
    </section>
  );
}

/** Dedicated Problem-Solution section with custom imagery for both sides. */
export function ProblemSolutionSection({ content }: { content: unknown }) {
  const c = normalizeProblemSolution(content);
  const meta = sectionMeta(content);
  if (!c.problemTitle && !c.problemBody && !c.solutionTitle && !c.solutionBody) return null;
  return (
    <section className={`${sectionBgClass(meta.background)} py-12 sm:py-16`}>
      <div className="mx-auto max-w-5xl px-4">
        {(c.heading || c.subheading) && (
          <div className="mx-auto mb-8 max-w-2xl text-center">
            {c.heading && <h2 className="text-2xl font-extrabold text-brand-deep sm:text-3xl">{c.heading}</h2>}
            {c.subheading && <p className="mt-2 text-sm text-muted-foreground sm:text-base">{c.subheading}</p>}
          </div>
        )}
        <div className="grid gap-6 md:grid-cols-2">
          <article className="overflow-hidden rounded-2xl border bg-card shadow-card">
            {c.problemImage && <img src={c.problemImage} alt={c.problemTitle || c.problemBadge} className="aspect-[16/10] w-full object-cover" loading="lazy" />}
            <div className="space-y-3 p-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-3 py-1 text-xs font-bold text-destructive"><AlertCircle className="size-3.5" />{c.problemBadge}</span>
              {c.problemTitle && <h3 className="text-xl font-bold text-brand-deep">{c.problemTitle}</h3>}
              {c.problemBody && <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">{c.problemBody}</p>}
            </div>
          </article>
          <article className="overflow-hidden rounded-2xl border border-royal/25 bg-card shadow-card">
            {c.solutionImage && <img src={c.solutionImage} alt={c.solutionTitle || c.solutionBadge} className="aspect-[16/10] w-full object-cover" loading="lazy" />}
            <div className="space-y-3 p-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-bold text-success"><CheckCircle2 className="size-3.5" />{c.solutionBadge}</span>
              {c.solutionTitle && <h3 className="text-xl font-bold text-brand-deep">{c.solutionTitle}</h3>}
              {c.solutionBody && <p className="whitespace-pre-line text-sm leading-7 text-foreground">{c.solutionBody}</p>}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

/** Product Video section supporting uploaded MP4/WebM, YouTube, and Vimeo (never autoplays with sound). */
export function VideoShowcaseSection({ content, primaryProductId, preview = false }: { content: unknown; primaryProductId?: string | null | undefined; preview?: boolean }) {
  const c = normalizeVideoShowcase(content);
  const meta = sectionMeta(content);
  const catalog = useQuery(catalogQuery).data;
  const productId = c.productId || primaryProductId || "";
  const product = catalog?.products.find((p) => p.id === productId);
  const variants = product ? (catalog?.variants.filter((v) => v.product_id === product.id) ?? []) : [];
  const embed = videoEmbedUrl(c.youtubeUrl);
  const hasVideo = Boolean(c.videoUrl || embed);
  if (!hasVideo && !preview) return null;

  return (
    <section className={`${sectionBgClass(meta.background)} py-12 sm:py-16`}>
      <div className="mx-auto max-w-4xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          {c.badge && <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3.5 py-1 text-xs font-bold text-primary shadow-card"><PlayCircle className="size-3.5" />{c.badge}</span>}
          {c.title && <h2 className="mt-3 text-2xl font-extrabold text-foreground sm:text-3xl">{c.title}</h2>}
          {c.subtitle && <p className="mt-2 text-sm text-muted-foreground sm:text-base">{c.subtitle}</p>}
        </div>
        {c.videoUrl ? (
          <div className="mt-6 overflow-hidden rounded-2xl border bg-muted shadow-card">
            <video
              src={c.videoUrl}
              poster={c.posterImage || product?.images[0] || undefined}
              controls
              playsInline
              preload="none"
              className="aspect-video w-full bg-foreground/5 object-contain"
            />
          </div>
        ) : embed ? (
          <div className="mt-6 overflow-hidden rounded-2xl border bg-muted shadow-card">
            <div className="aspect-video w-full">
              <iframe src={embed} title={c.title || "Product demo video"} className="h-full w-full" loading="lazy"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            </div>
          </div>
        ) : (
          <div className="mt-6 grid aspect-video place-items-center rounded-2xl border border-dashed bg-card text-sm text-muted-foreground">Upload an MP4 video or paste a YouTube / Vimeo link in Admin</div>
        )}
        {c.showActions && (product || safeHref(c.ctaLink)) && (
          <div className="mx-auto mt-6 max-w-xl rounded-2xl border bg-card p-5 shadow-card">
            <ProductActions product={product} variants={variants} addLabel={c.addToCartLabel} buyLabel={c.buyNowLabel} fallbackLink={c.ctaLink} />
          </div>
        )}
      </div>
    </section>
  );
}

/** Customer reviews section showing admin-approved reviews plus a pending-approval submission form. */
export function LandingReviewsSection({ content, landingPageId }: { content: unknown; landingPageId?: string | undefined }) {
  const c = normalizeReviews(content);
  const { data: approved = [] } = useQuery({ ...landingReviewsQuery(landingPageId ?? "00000000-0000-0000-0000-000000000000"), enabled: !!landingPageId });
  const manual = c.items.filter((r) => r.text.trim());
  const allReviews = [
    ...approved.map((r) => ({ key: r.id, name: r.author_name, rating: r.rating, text: r.comment })),
    ...manual.map((r, i) => ({ key: `m-${i}`, name: r.name, rating: r.rating, text: r.text })),
  ];
  if (!allReviews.length && (!c.allowSubmissions || !landingPageId)) return null;

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <div className="mx-auto mb-8 max-w-2xl text-center">
        {c.title && <h2 className="text-2xl font-extrabold text-brand-deep sm:text-3xl">{c.title}</h2>}
        {c.subtitle && <p className="mt-2 text-sm text-muted-foreground">{c.subtitle}</p>}
      </div>
      {allReviews.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {allReviews.map((r) => (
            <figure key={r.key} className="flex flex-col rounded-2xl border bg-card p-5 shadow-card">
              <div className="flex gap-0.5 text-orange" aria-label={`${r.rating} out of 5 stars`}>
                {Array.from({ length: 5 }, (_, k) => <Star key={k} className={`size-4 ${k < r.rating ? "fill-current" : "opacity-25"}`} />)}
              </div>
              <blockquote className="mt-3 flex-1 break-words text-sm leading-6 text-foreground">“{r.text}”</blockquote>
              {r.name && <figcaption className="mt-4 text-sm font-bold text-brand-deep">— {r.name}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      {c.allowSubmissions && landingPageId && <LandingReviewForm landingPageId={landingPageId} />}
    </section>
  );
}

function LandingReviewForm({ landingPageId }: { landingPageId: string }) {
  const [name, setName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = validateReview({ authorName: name, rating, comment });
    if (problem) { setError(problem); return; }
    setBusy(true); setError("");
    try {
      const res = await submitLandingReview({ data: { landingPageId, authorName: name.trim(), rating, comment: comment.trim() } });
      if (!res.ok) { setError("Your review could not be submitted. Please try again."); return; }
      setDone(true);
    } catch {
      setError("Your review could not be submitted. Please try again.");
    } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div role="status" className="mx-auto mt-8 max-w-xl rounded-2xl border border-success/30 bg-card p-6 text-center shadow-card">
        <p className="font-bold text-brand-deep">Thank you for your review!</p>
        <p className="mt-1 text-sm text-muted-foreground">Your review has been submitted and will appear live once approved by our team.</p>
      </div>
    );
  }

  const input = "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring";
  return (
    <form onSubmit={submit} noValidate className="mx-auto mt-8 max-w-xl space-y-4 rounded-2xl border bg-card p-6 shadow-card">
      <div>
        <h3 className="text-base font-bold text-brand-deep">Share your review</h3>
        <p className="text-xs text-muted-foreground">Reviews are checked by our team before appearing on this page.</p>
      </div>
      <div className="flex items-center gap-1" role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} stars`} onClick={() => setRating(n)} className="p-1">
            <Star className={`size-6 ${n <= rating ? "fill-orange text-orange" : "text-muted-foreground/35"}`} />
          </button>
        ))}
      </div>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Your name" aria-label="Your name" className={input} />
      <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="Write your experience with this product…" aria-label="Your review" className={input} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy} className="w-full rounded-xl">{busy ? "Submitting…" : "Submit review"}</Button>
    </form>
  );
}