import { selectProducts, type Product } from './catalog';

export const HOMEPAGE_KEY = 'homepage';
export const SECTION_IDS = ['hero', 'categories', 'featured', 'promos', 'newArrivals', 'bestSellers', 'trust', 'newsletter', 'offers'] as const;
export type SectionId = (typeof SECTION_IDS)[number];
export const SECTION_LABELS: Record<SectionId, string> = {
  hero: 'Banner slider', categories: 'Category strip', featured: 'Featured products', promos: 'Two promo banners',
  newArrivals: 'New arrivals', bestSellers: 'Best sellers (real sales)', trust: 'Why shop with us', newsletter: 'Newsletter sign-up',
  offers: 'Special offers (discounted products)',
};
export type HomeSection = { id: SectionId; visible: boolean };
export type PromoBanner = { title: string; text: string; imageUrl: string | null; ctaLabel: string; ctaLink: string };
export type HomepageSettings = { sections: HomeSection[]; promos: PromoBanner[] };
export const DEFAULT_PROMOS: PromoBanner[] = [
  { title: 'কিচেন এসেনশিয়ালস', text: 'রান্না হোক সহজ ও দ্রুত', imageUrl: null, ctaLabel: 'এখনই দেখুন', ctaLink: '/category/kitchen-accessories' },
  { title: 'স্মার্ট গ্যাজেটস', text: 'প্রতিদিনের জীবন আরও স্মার্ট', imageUrl: null, ctaLabel: 'এখনই দেখুন', ctaLink: '/category/gadgets' },
];
export const DEFAULT_HOMEPAGE: HomepageSettings = {
  sections: SECTION_IDS.map((id) => ({ id, visible: id !== 'offers' })),
  promos: DEFAULT_PROMOS,
};
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
/** Same-site path or https link; anything else becomes /shop. */
export function promoLink(v: unknown): string {
  const s = str(v, 300);
  if ((s.startsWith('/') && !s.startsWith('//') && !s.includes('\\')) || /^https:\/\/\S+$/.test(s)) return s;
  return '/shop';
}
export function normalizePromos(raw: unknown): PromoBanner[] {
  if (!Array.isArray(raw)) return DEFAULT_PROMOS;
  return [0, 1].map((i) => {
    const r = (raw[i] && typeof raw[i] === 'object' ? raw[i] : {}) as Record<string, unknown>;
    const img = typeof r['imageUrl'] === 'string' && r['imageUrl'].startsWith('https://') ? r['imageUrl'].slice(0, 500) : null;
    return { title: str(r['title'], 60), text: str(r['text'], 120), imageUrl: img, ctaLabel: str(r['ctaLabel'], 30), ctaLink: promoLink(r['ctaLink']) };
  });
}

/** Keeps saved order, drops unknown ids and duplicates, appends any missing sections as hidden. */
export function normalizeHomepage(raw: unknown): HomepageSettings {
  const list = raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>)['sections']) ? ((raw as Record<string, unknown>)['sections'] as unknown[]) : null;
  const promos = normalizePromos(raw && typeof raw === 'object' ? (raw as Record<string, unknown>)['promos'] : undefined);
  if (!list) return { ...DEFAULT_HOMEPAGE, promos };
  const seen = new Set<SectionId>();
  const sections: HomeSection[] = [];
  for (const s of list) {
    const r = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
    const id = r['id'] as SectionId;
    if (!SECTION_IDS.includes(id) || seen.has(id)) continue;
    seen.add(id);
    sections.push({ id, visible: r['visible'] === true });
  }
  for (const id of SECTION_IDS) if (!seen.has(id)) sections.push({ id, visible: false });
  return { sections, promos };
}

const newest = (a: Product, b: Product) => b.created_at.localeCompare(a.created_at) || a.slug.localeCompare(b.slug);
/** Active products that have a higher "compare at" price than their price, biggest discount first. */
export function offerProducts(products: Product[]) {
  const pct = (p: Product) => (p.compare_at_price ? (p.compare_at_price - p.price) / p.compare_at_price : 0);
  return selectProducts(products).filter((p) => p.compare_at_price != null && p.compare_at_price > p.price).sort((a, b) => pct(b) - pct(a) || newest(a, b)).slice(0, 8);
}
export const newArrivals = (products: Product[]) => selectProducts(products).sort(newest).slice(0, 8);

/** Products in the order the sales ranking returned, skipping any no longer active. */
export function bestSellers(products: Product[], rankedIds: string[]) {
  const byId = new Map(selectProducts(products).map((p) => [p.id, p]));
  return rankedIds.map((id) => byId.get(id)).filter((p): p is Product => !!p).slice(0, 8);
}
