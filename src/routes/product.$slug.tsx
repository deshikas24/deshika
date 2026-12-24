import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { track } from '@/lib/tracking';
import { ChevronLeft, ChevronRight, Check, X } from 'lucide-react';
import { catalogQuery, reviewsQuery } from '@/lib/catalog.queries';
import { ProductReviews } from '@/components/ProductReviews';
import { formatBDT, totalStock, variantPrice, variantsFor } from '@/lib/catalog';
import { jsonLd, pageHead, productJsonLd, productSeo } from '@/lib/seo';
import { CatalogError, CatalogNotFound } from '@/components/CatalogGrid';
import { ProductImage } from '@/components/ProductImage';
import { Button } from '@/components/ui/button';
import { AddToCartButton } from '@/components/AddToCartButton';
import { WishlistButton } from '@/components/WishlistButton';
import { FlashSaleCountdown } from '@/components/FlashSaleCountdown';
import { ProductCard } from '@/components/ProductCard';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { normalizeFaqs, normalizeFeatures, youtubeEmbedUrl } from '@/lib/product-extras';
import { ProductContactActions } from '@/components/SupportLauncher';

export const Route = createFileRoute('/product/$slug')({ staticData: { sitemap: true },
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(catalogQuery);
    const product = data.products.find(p => p.slug === params.slug && p.is_active);
    if (!product) throw notFound();
    await context.queryClient.ensureQueryData(reviewsQuery(product.id)).catch(() => undefined);
    return { product, categoryName: data.categories.find(c => c.id === product.category_id)?.name ?? null };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return pageHead({ path: `/product/${params.slug}`, title: 'Product unavailable — Comfort Z', description: 'Discover the Comfort Z collection.', noindex: true });
    const { product, categoryName } = loaderData;
    const seo = productSeo(product);
    return { ...pageHead({ path: `/product/${product.slug}`, title: seo.title, description: seo.description, image: product.images[0], type: 'product' }), scripts: [jsonLd(productJsonLd(product, categoryName ?? undefined))] };
  },
  errorComponent: CatalogError,
  notFoundComponent: CatalogNotFound,
  component: ProductPage,
});
function ProductPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(catalogQuery);
  const product = data.products.find(p => p.slug === slug && p.is_active);
  const [gallery, setGallery] = useState({ slug, index: 0 });
  const [pick, setPick] = useState<{ slug: string; size?: string; color?: string }>({ slug });
  useEffect(() => { if (product) track.viewContent({ id: product.id, name: product.name, price: product.price, quantity: 1, category: data.categories.find(c => c.id === product.category_id)?.name }); }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!product) return <CatalogNotFound />;
  const index = gallery.slug === slug ? gallery.index : 0;
  const category = data.categories.find(c => c.id === product.category_id);
  const variants = variantsFor(data.variants, product.id);
  const sel = pick.slug === slug ? pick : { slug };
  const sizes = [...new Set(variants.map(v => v.size?.trim()).filter((x): x is string => !!x))];
  const colors = [...new Set(variants.map(v => v.color?.trim()).filter((x): x is string => !!x))];
  const matches = (v: (typeof variants)[number], size?: string, color?: string) => (!sizes.length || (v.size?.trim() ?? '') === size) && (!colors.length || (v.color?.trim() ?? '') === color);
  const variant = variants.find(v => matches(v, sel.size, sel.color));
  // An option is greyed out when no in-stock option exists for it alongside the other current choice.
  const available = (kind: 'size' | 'color', value: string) => variants.some(v => v.stock > 0 && (v[kind]?.trim() ?? '') === value && (kind === 'size' ? !sel.color || !colors.length || v.color?.trim() === sel.color : !sel.size || !sizes.length || v.size?.trim() === sel.size));
  const inStock = variant ? variant.stock > 0 : totalStock(product, data.variants) > 0;
  const price = variantPrice(product, variant);
  const optionGroup = (kind: 'size' | 'color', title: string, values: string[]) => values.length > 0 && <fieldset className="mt-6"><legend className="text-sm font-bold">{title}{sel[kind] && <span className="ml-2 font-normal text-muted-foreground">{sel[kind]}</span>}</legend><div className="mt-3 flex flex-wrap gap-2">{values.map(value => { const on = sel[kind] === value; const ok = available(kind, value); return <button key={value} type="button" aria-pressed={on} onClick={() => setPick({ ...sel, slug, [kind]: on ? undefined : value })} className={`min-h-11 min-w-11 rounded-md border px-4 text-sm font-semibold transition-colors ${on ? 'border-brand-deep bg-brand-deep text-primary-foreground' : 'border-input hover:border-brand-deep'} ${ok ? '' : 'opacity-40 line-through'}`}>{value}</button>; })}</div></fieldset>;
  const video = youtubeEmbedUrl(product.video_url);
  const features = normalizeFeatures(product.features);
  const faqs = normalizeFaqs(product.faqs);
  const others = data.products.filter(p => p.is_active && p.id !== product.id);
  const related = [...others.filter(p => product.category_id && p.category_id === product.category_id), ...others.filter(p => !product.category_id || p.category_id !== product.category_id)].slice(0, 4);
  const changeImage = (next: number) => setGallery({ slug, index: (next + product.images.length) % product.images.length });
  return <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
    <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><Link to="/shop" className="py-2">Shop</Link><span>/</span>{category && <><Link to="/category/$slug" params={{ slug: category.slug }} className="py-2">{category.name}</Link><span>/</span></>}<span className="text-foreground">{product.name}</span></nav>
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
      <div className="min-w-0 lg:sticky lg:top-28 lg:self-start">
        <div className="flex flex-col gap-3 md:flex-row-reverse md:gap-4">
          <div className="group relative aspect-square min-w-0 flex-1 overflow-hidden rounded-2xl border bg-card shadow-sm" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--zx", `${((e.clientX - r.left) / r.width) * 100}%`); e.currentTarget.style.setProperty("--zy", `${((e.clientY - r.top) / r.height) * 100}%`); }}>
            <ProductImage key={index} src={product.images[index]} alt={product.name} className="h-full w-full object-contain p-2 animate-in fade-in duration-300 transition-transform [transform-origin:var(--zx,50%)_var(--zy,50%)] md:group-hover:scale-[1.8]" />
            {product.images.length > 1 && <>
              <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between md:opacity-0 md:transition-opacity md:group-hover:opacity-100"><Button variant="outline" size="icon" className="pointer-events-auto rounded-full bg-card/90 shadow" aria-label="Previous image" onClick={() => changeImage(index - 1)}><ChevronLeft /></Button><Button variant="outline" size="icon" className="pointer-events-auto rounded-full bg-card/90 shadow" aria-label="Next image" onClick={() => changeImage(index + 1)}><ChevronRight /></Button></div>
              <span className="absolute bottom-3 right-3 rounded-full bg-foreground/75 px-2.5 py-1 text-xs font-semibold text-background">{index + 1} / {product.images.length}</span>
            </>}
          </div>
          {product.images.length > 1 && <div className="flex gap-2 overflow-x-auto pb-1 md:max-h-[34rem] md:w-20 md:shrink-0 md:flex-col md:overflow-y-auto md:overflow-x-hidden md:pb-0 [scrollbar-width:thin]">{product.images.map((image, i) => <button type="button" key={`${image}-${i}`} className={`size-16 shrink-0 overflow-hidden rounded-lg border-2 bg-card transition sm:size-20 ${index === i ? 'border-primary shadow-sm' : 'border-border opacity-70 hover:opacity-100'}`} onClick={() => changeImage(i)} aria-label={`View image ${i + 1}`} aria-pressed={index === i}><ProductImage src={image} alt={`${product.name}, image ${i + 1}`} className="h-full w-full object-contain" /></button>)}</div>}
        </div>
      </div>
      <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-royal">{category?.name ?? 'Comfort Z collection'}</p><h1 className="mt-2 text-2xl font-extrabold leading-tight text-foreground sm:text-3xl lg:text-4xl">{product.name}</h1><div className="mt-4 flex flex-wrap items-baseline gap-3"><span className="text-3xl font-extrabold text-brand-deep">{formatBDT(price)}</span>{product.compare_at_price != null && product.compare_at_price > price && <><del className="text-base text-muted-foreground">{formatBDT(product.compare_at_price)}</del><span className="rounded-full bg-orange px-2.5 py-0.5 text-xs font-bold text-orange-foreground">Save {formatBDT(product.compare_at_price - price)}</span></>}</div><FlashSaleCountdown end={product.flash_sale_end_time} size="lg" /><p className="mt-5 flex items-center gap-2 text-sm font-semibold">{inStock ? <Check className="size-4 text-brand-deep" /> : <X className="size-4 text-muted-foreground" />}{inStock ? (variant ? `In stock · ${variant.stock} left` : 'In stock') : 'Out of stock'}</p>
      {optionGroup('size', 'Size', sizes)}{optionGroup('color', 'Color', colors)}
      <div className="mt-6"><div className="grid gap-3 sm:grid-cols-2"><AddToCartButton product={product} variant={variant} needsVariant={variants.length > 0} className="h-12 text-base font-bold" /><AddToCartButton buyNow product={product} variant={variant} needsVariant={variants.length > 0} className="h-12 text-base font-bold" /></div><ProductContactActions name={product.name} /><WishlistButton productId={product.id} variant="full" className="mt-3 h-11 w-full" /></div>
      <div className="mt-8 border-t pt-6"><h2 className="text-sm font-bold">Description</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-foreground/80">{product.description || 'No description available.'}</p></div></div>
    </div>
    {video && <section className="mt-14"><h2 className="text-xl font-bold text-brand-deep sm:text-2xl">Video review</h2><div className="mt-5 aspect-video w-full overflow-hidden rounded-xl bg-muted shadow-sm"><iframe src={video} title={`${product.name} video review`} className="h-full w-full" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div></section>}
    {features.length > 0 && <section className="mt-14"><h2 className="text-xl font-bold text-brand-deep sm:text-2xl">Product features</h2><ul className="mt-5 grid gap-3 sm:grid-cols-2">{features.map((f, i) => <li key={i} className="flex items-start gap-3 rounded-xl border bg-card p-4 text-sm shadow-sm"><Check className="mt-0.5 size-4 shrink-0 text-primary" /><span className="min-w-0 break-words">{f}</span></li>)}</ul></section>}
    {faqs.length > 0 && <section className="mt-14"><h2 className="text-xl font-bold text-brand-deep sm:text-2xl">Frequently asked questions</h2><Accordion type="single" collapsible className="mt-4 rounded-xl border bg-card px-4 shadow-sm">{faqs.map((f, i) => <AccordionItem key={i} value={`faq-${i}`} className={i === faqs.length - 1 ? 'border-b-0' : ''}><AccordionTrigger className="text-left">{f.question}</AccordionTrigger><AccordionContent className="whitespace-pre-line text-muted-foreground">{f.answer}</AccordionContent></AccordionItem>)}</Accordion></section>}
    <ProductReviews productId={product.id} />
    {related.length > 0 && <section className="mt-14"><h2 className="text-xl font-bold text-brand-deep sm:text-2xl">You may also like</h2><div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">{related.map(p => <ProductCard key={p.id} product={p} category={data.categories.find(c => c.id === p.category_id)?.name} />)}</div></section>}
  </section>;
}