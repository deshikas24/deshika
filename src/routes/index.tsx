import { CategoryCarousel } from '@/components/CategoryCarousel';
import { homepageCategories } from '@/lib/category-admin';
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, Banknote, LayoutGrid, ShieldCheck, Truck, RotateCcw } from 'lucide-react';
import useEmblaCarousel from 'embla-carousel-react';
import { HERO_FALLBACK, type StorefrontSettings } from '@/lib/site-settings';
import { catalogQuery, homepageQuery, seoQuery, storefrontQuery } from '@/lib/catalog.queries';
import { featuredProducts, type Product, type Category } from '@/lib/catalog';
import { bestSellers, newArrivals, offerProducts, type PromoBanner, type SectionId } from '@/lib/homepage';
import { useQuery } from '@tanstack/react-query';
import { productStatsQuery } from '@/lib/catalog.queries';
import { Newsletter } from '@/components/Newsletter';
import type { ReactNode } from 'react';
import { DEFAULT_SEO, SITE_URL, jsonLd, organizationJsonLd, pageHead } from '@/lib/seo';
import { CatalogGrid, CatalogError, CatalogNotFound } from '@/components/CatalogGrid';

export const Route = createFileRoute("/")({ staticData: { sitemap: true },
  loader: async ({ context }) => {
    const [, storefront, seo] = await Promise.all([context.queryClient.ensureQueryData(catalogQuery), context.queryClient.ensureQueryData(storefrontQuery), context.queryClient.ensureQueryData(seoQuery), context.queryClient.ensureQueryData(homepageQuery)]);
    return { seo, logoUrl: storefront.logoUrl, heroImage: storefront.heroImages[0] ?? null };
  },
  head: ({ loaderData }) => {
    const seo = loaderData?.seo ?? DEFAULT_SEO;
    return {
      ...pageHead({ path: '/', title: seo.homeTitle, description: seo.homeDescription, image: loaderData?.heroImage }),
      scripts: [jsonLd(organizationJsonLd(loaderData?.logoUrl ?? null)), jsonLd({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Comfort Z', url: SITE_URL })],
    };
  },
  errorComponent: CatalogError,
  notFoundComponent: CatalogNotFound,
  component: Index,
});

function Index() {
  const { data } = useSuspenseQuery(catalogQuery);
  const { data: hero } = useSuspenseQuery(storefrontQuery);
  const { data: layout } = useSuspenseQuery(homepageQuery);
  const stats = useQuery(productStatsQuery).data;
  const slides = hero.heroImages;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setActive((i) => (i + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [slides.length, paused, active]);
  const current = slides.length ? active % slides.length : 0;
  const blocks: Record<SectionId, ReactNode> = {
    hero: <HeroSlider hero={hero} slides={slides} current={current} onPick={setActive} onPause={setPaused} fallbackImages={featuredProducts(data.products).map((p) => p.images[0]).filter((u): u is string => !!u).slice(0, 4)} />,
    trust: <WhyUs />,
    promos: <PromoBanners promos={layout.promos} />,
    bestSellers: <ProductRow eyebrow="Customer favourites" title="Best Sellers" products={bestSellers(data.products, stats?.bestSellerIds ?? [])} categories={data.categories} to="best" />,
    newsletter: <Newsletter />,
    categories: <>
    {homepageCategories(data.categories).length > 0 && <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-7">
      <div className="pb-4 sm:pb-6">
        <div className="flex items-center gap-3">
          <h2 className="shrink-0 text-sm font-black uppercase tracking-wide text-foreground sm:text-base">CATEGORIES</h2>
          <div className="h-px flex-1 bg-border" />
          <Link to="/shop" className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-bold text-foreground shadow-sm transition-colors hover:border-royal hover:text-royal sm:text-[13px]">
            <LayoutGrid className="size-3.5 text-royal" />All Products
          </Link>
        </div>
        <div className="mt-4"><CategoryCarousel categories={homepageCategories(data.categories)} /></div>
      </div>
    </section>}
    </>,
    featured: <ProductRow title="Top Picks for You" products={featuredProducts(data.products)} categories={data.categories} />,
    newArrivals: <ProductRow title="New Arrivals" products={newArrivals(data.products)} categories={data.categories} />,
    offers: <ProductRow title="Special Offers" products={offerProducts(data.products)} categories={data.categories} />,
  };
  return <>{layout.sections.filter((x) => x.visible).map((x) => <div key={x.id}>{blocks[x.id]}</div>)}</>;
}


function ProductRow({ title, products, categories }: { eyebrow?: string; title: string; products: Product[]; categories: Category[]; to?: 'new' | 'best' | 'deals' }) {
  if (!products.length) return null;
  return (
    <section className="relative z-0 mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-4 flex items-center gap-3">
        <h2 className="shrink-0 text-base font-black uppercase tracking-wide text-foreground sm:text-lg">{title}</h2>
        <div className="h-px flex-1 bg-border" />
      </div>
      <CatalogGrid products={products} categories={categories} />
    </section>
  );
}

function PromoBanners({ promos }: { promos: PromoBanner[] }) {
  const shown = promos.filter((p) => p.title || p.imageUrl);
  if (!shown.length) return null;
  return (
    <section className="mx-auto grid max-w-7xl gap-3.5 px-4 py-3 sm:px-6 md:grid-cols-2">
      {shown.map((p, i) => {
        const external = p.ctaLink.startsWith('https://');
        return (
          <a key={i} href={p.ctaLink} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="group relative isolate flex aspect-[2/1] overflow-hidden rounded-2xl border border-primary/10 bg-primary p-5 text-primary-foreground shadow-card transition-shadow hover:shadow-lift sm:p-6">
            {p.imageUrl && <img src={p.imageUrl} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />}
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-primary/95 via-primary/70 to-transparent" />
            <div className="flex max-w-[72%] flex-col justify-center">
              {p.title && <h3 className="font-bn text-lg font-bold leading-snug sm:text-xl">{p.title}</h3>}
              {p.text && <p className="mt-1 font-bn text-xs text-primary-foreground/80 sm:text-sm">{p.text}</p>}
              {p.ctaLabel && <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-card px-3.5 py-1.5 font-bn text-xs font-semibold text-primary transition-colors group-hover:bg-tint">{p.ctaLabel}<ArrowRight className="size-3.5" /></span>}
            </div>
          </a>
        );
      })}
    </section>
  );
}

const PROMISES = [
  { label: 'সারা দেশে ডেলিভারি', Icon: Truck },
  { label: 'ক্যাশ অন ডেলিভারি', Icon: Banknote },
  { label: '৭ দিনে সহজ রিটার্ন', Icon: RotateCcw },
  { label: '১০০% অরিজিনাল পণ্য', Icon: BadgeCheck },
  { label: 'নিরাপদ পেমেন্ট (bKash, Nagad)', Icon: ShieldCheck },
];

function WhyUs() {
  return (
    <section aria-labelledby="why-us" className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7">
      <div className="flex items-center gap-3"><h2 id="why-us" className="shrink-0 text-base font-black uppercase tracking-wide text-foreground sm:text-lg">Why Shop With Us?</h2><div className="h-px flex-1 bg-border" /></div>
      <ul className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {PROMISES.map(({ label, Icon }, i) => (
          <li key={label} className={`flex items-center gap-2.5 rounded-xl border bg-card p-3 font-bn text-xs font-medium leading-5 sm:text-[13px] ${i === 4 ? 'col-span-2 sm:col-span-1' : ''}`}>
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-tint text-royal"><Icon className="size-4" /></span>{label}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Edge-to-edge full-width promotional banner right under the header — no container frame or arrow buttons. */
function HeroSlider({ hero, slides, current, onPick, onPause, fallbackImages }: { hero: StorefrontSettings; slides: string[]; current: number; onPick: (i: number) => void; onPause: (paused: boolean) => void; fallbackImages: string[] }) {
  const [viewport, carousel] = useEmblaCarousel({ loop: true, align: 'start', duration: 30 });
  useEffect(() => {
    if (!carousel) return;
    const select = () => onPick(carousel.selectedScrollSnap());
    carousel.on('select', select);
    return () => { carousel.off('select', select); };
  }, [carousel, onPick]);
  useEffect(() => { carousel?.scrollTo(current, window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, [carousel, current]);
  const title = hero.heroTitle || HERO_FALLBACK.title;
  const external = hero.heroCtaLink.startsWith('https://');
  const linkProps = external ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  return (
    <section className="w-full" aria-roledescription="carousel" aria-label="Promotions" onMouseEnter={() => onPause(true)} onMouseLeave={() => onPause(false)} onFocus={() => onPause(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) onPause(false); }} onTouchStart={() => onPause(true)} onTouchEnd={() => onPause(false)}>
      <h1 className="sr-only">{title}</h1>
      <div ref={viewport} className="relative mx-auto aspect-[1920/850] w-full max-w-screen-2xl overflow-hidden bg-primary/5">
        {slides.length > 0 ? <div className="flex h-full touch-pan-y">{slides.map((src, i) => (
          <a key={src} href={hero.heroCtaLink} {...linkProps} aria-hidden={i !== current} tabIndex={i === current ? 0 : -1}
            className="relative h-full min-w-0 flex-[0_0_100%] [touch-action:pan-y]">
            <img src={src} alt={`Promotion ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} className="h-full w-full object-cover" />
          </a>
        ))}</div> : fallbackImages.length > 0 ? (
          <div className="grid h-full grid-cols-2 gap-1 sm:grid-cols-4">
            {fallbackImages.map((src) => <img key={src} src={src} alt="" className="h-full w-full bg-muted object-cover" />)}
          </div>
        ) : <div className="grid h-full place-items-center font-display text-4xl font-extrabold text-primary sm:text-6xl">Comfort<span className="text-royal">&nbsp;Z</span></div>}
        {slides.length > 1 && <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
          {slides.map((_, i) => (
            <button key={i} type="button" aria-label={`Show slide ${i + 1}`} aria-pressed={i === current} onClick={() => onPick(i)} className="grid size-6 place-items-center rounded-full">
              <span className={`h-1.5 rounded-full shadow-sm transition-all ${i === current ? 'w-6 bg-royal' : 'w-1.5 bg-card/80'}`} />
            </button>
          ))}
        </div>}
      </div>
    </section>
  );
}
