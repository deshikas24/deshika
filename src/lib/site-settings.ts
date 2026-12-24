/** Store look settings saved in site_settings 'storefront'. Colours are fixed in src/styles.css, not here. */
export type StorefrontSettings = {
  /** Three short lines shown in the thin top bar; empty lines are skipped, all empty hides the bar. */
  announcementItems: string[];
  /** Small line under the logo. */
  tagline: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  /** Where the banner button goes: a page on this site ("/shop") or an https link. */
  heroCtaLink: string;
  /** First slider image, kept for older saved settings. */
  heroImageUrl: string | null;
  heroImages: string[];
  logoUrl: string | null;
  footerLogoUrl: string | null;
  faviconUrl: string | null;
  footerDescription: string;
};

export const STOREFRONT_KEY = "storefront";
export const MAX_SLIDES = 8;
export const ANNOUNCEMENT_COUNT = 3;

export const DEFAULT_ANNOUNCEMENTS = ["সারা বাংলাদেশে ক্যাশ অন ডেলিভারি", "সহজ রিটার্ন সুবিধা", "প্রথম অর্ডারে বিশেষ ছাড়"];

/** Shown on the banner when the matching text is left empty in Admin → Homepage. */
export const HERO_FALLBACK = {
  title: "স্মার্ট গ্যাজেট ও হোম এসেনশিয়ালস, এক জায়গায়",
  subtitle: "আসল পণ্য, সাশ্রয়ী দাম আর সারা বাংলাদেশে দ্রুত ক্যাশ অন ডেলিভারি।",
  ctaLabel: "এখনই কিনুন",
};

export const DEFAULT_STOREFRONT: StorefrontSettings = {
  announcementItems: DEFAULT_ANNOUNCEMENTS,
  tagline: "Smart gadgets & home essentials",
  heroEyebrow: "",
  heroTitle: HERO_FALLBACK.title,
  heroSubtitle: HERO_FALLBACK.subtitle,
  heroCtaLabel: HERO_FALLBACK.ctaLabel,
  heroCtaLink: "/shop",
  heroImageUrl: null,
  heroImages: [],
  logoUrl: null,
  footerLogoUrl: null,
  faviconUrl: null,
  footerDescription: "",
};

function text(v: unknown, fallback: string, max: number) {
  return typeof v === "string" ? v.trim().slice(0, max) : fallback;
}

const safeUrl = (v: unknown) => (typeof v === "string" && v.startsWith("https://") ? v.slice(0, 500) : null);

/** A same-site path ("/shop?sort=deals") or an https link; anything else falls back to the shop. */
export function safeLink(v: unknown): string {
  if (typeof v !== "string") return "/shop";
  const s = v.trim().slice(0, 300);
  if (s.startsWith("/") && !s.startsWith("//") && !s.includes("\\")) return s;
  if (/^https:\/\/[^\s]+$/.test(s)) return s;
  return "/shop";
}

/** Turns whatever is stored into safe, complete settings. */
export function normalizeStorefront(raw: unknown): StorefrontSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof StorefrontSettings, unknown>>;
  const d = DEFAULT_STOREFRONT;
  const list = Array.isArray(r.heroImages) ? r.heroImages.map(safeUrl).filter((u): u is string => !!u) : [];
  const legacy = safeUrl(r.heroImageUrl);
  const heroImages = (list.length ? list : legacy ? [legacy] : []).slice(0, MAX_SLIDES);
  const items = Array.isArray(r.announcementItems)
    ? Array.from({ length: ANNOUNCEMENT_COUNT }, (_, i) => text((r.announcementItems as unknown[])[i], "", 60))
    : d.announcementItems;
  return {
    announcementItems: items,
    tagline: text(r.tagline, d.tagline, 50),
    heroEyebrow: text(r.heroEyebrow, d.heroEyebrow, 80),
    heroTitle: text(r.heroTitle, d.heroTitle, 80),
    heroSubtitle: text(r.heroSubtitle, d.heroSubtitle, 240),
    heroCtaLabel: text(r.heroCtaLabel, d.heroCtaLabel, 40),
    heroCtaLink: safeLink(r.heroCtaLink),
    heroImageUrl: heroImages[0] ?? null,
    heroImages,
    logoUrl: safeUrl(r.logoUrl),
    footerLogoUrl: safeUrl(r.footerLogoUrl),
    faviconUrl: safeUrl(r.faviconUrl),
    footerDescription: text(r.footerDescription, "", 400),
  };
}
