import type { Product } from './catalog';

/** Public address of the store. Set VITE_SITE_URL at build time on your own host. */
export const SITE_URL = String(import.meta.env['VITE_SITE_URL'] || 'https://deshika.pages.dev').replace(/\/+$/, '');
export const SITE_NAME = 'Deshika';
export const SEO_KEY = 'seo';
export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 170;

export type SeoSettings = { homeTitle: string; homeDescription: string };
export const DEFAULT_SEO: SeoSettings = {
  homeTitle: 'Deshika (দেশিকা) — Online shopping in Bangladesh',
  homeDescription: "Deshika (দেশিকা) — your online shop in Bangladesh. Quality products with Cash on Delivery all over Bangladesh.",
};

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Empty saved values fall back to the defaults so the homepage always has a title and description. */
export function normalizeSeo(raw: unknown): SeoSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    homeTitle: clean(r['homeTitle'], SEO_TITLE_MAX) || DEFAULT_SEO.homeTitle,
    homeDescription: clean(r['homeDescription'], SEO_DESCRIPTION_MAX) || DEFAULT_SEO.homeDescription,
  };
}

/** Turns long text into a search-friendly snippet that ends on a whole word. */
export function snippet(text: string | null | undefined, max = 160) {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 40 ? cut.lastIndexOf(' ') : cut.length)}…`;
}

/** Share-sized rendition (1200x630) for Unsplash photos; other https URLs pass through. */
export function shareImage(url: string | null | undefined) {
  if (!url?.startsWith('https://')) return undefined;
  try {
    const u = new URL(url);
    if (u.hostname === 'images.unsplash.com') {
      u.searchParams.set('w', '1200'); u.searchParams.set('h', '630'); u.searchParams.set('fit', 'crop');
      return u.href;
    }
  } catch { return undefined; }
  return url;
}

export function productSeo(p: Pick<Product, 'name' | 'description' | 'seo_title' | 'seo_description'>) {
  return {
    title: p.seo_title?.trim() || `${p.name} — ${SITE_NAME}`,
    description: p.seo_description?.trim() || snippet(p.description) || `Shop ${p.name} at ${SITE_NAME}. Prices in BDT.`,
  };
}

export function pageHead(opts: { path: string; title: string; description: string; image?: string | null | undefined; type?: string; noindex?: boolean | undefined }) {
  const url = `${SITE_URL}${opts.path}`;
  const image = shareImage(opts.image);
  return {
    meta: [
      { title: opts.title },
      { name: 'description', content: opts.description },
      { property: 'og:title', content: opts.title },
      { property: 'og:description', content: opts.description },
      { property: 'og:type', content: opts.type ?? 'website' },
      { property: 'og:url', content: url },
      { property: 'og:site_name', content: SITE_NAME },
      { name: 'twitter:card', content: image ? 'summary_large_image' : 'summary' },
      { name: 'twitter:title', content: opts.title },
      { name: 'twitter:description', content: opts.description },
      ...(image ? [{ property: 'og:image', content: image }, { name: 'twitter:image', content: image }] : []),
      ...(opts.noindex ? [{ name: 'robots', content: 'noindex, nofollow' }] : []),
    ],
    links: opts.noindex ? [] : [{ rel: 'canonical', href: url }],
  };
}

export const jsonLd = (data: object) => ({ type: 'application/ld+json', children: JSON.stringify(data).replace(/</g, '\\u003c') });

export function productJsonLd(p: Product, categoryName?: string) {
  const { description } = productSeo(p);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description,
    sku: p.id,
    url: `${SITE_URL}/product/${p.slug}`,
    ...(p.images.length ? { image: p.images.filter((i) => i.startsWith('https://')) } : {}),
    ...(categoryName ? { category: categoryName } : {}),
    brand: { '@type': 'Brand', name: SITE_NAME },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/product/${p.slug}`,
      priceCurrency: 'BDT',
      price: Number(p.price).toFixed(2),
      availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };
}

export function organizationJsonLd(logoUrl: string | null) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    ...(logoUrl ? { logo: logoUrl } : {}),
    areaServed: 'BD',
  };
}
