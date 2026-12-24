import type { Product } from "./catalog";

export type RelatedMode = "same_category" | "categories" | "manual";
export type RelatedLayout = "grid" | "carousel";

export type RelatedProductsSettings = {
  enabled: boolean;
  heading: string;
  mode: RelatedMode;
  categoryIds: string[];
  productIds: string[];
  limit: number;
  layout: RelatedLayout;
};

export type LandingPageSettings = {
  seoTitle: string;
  seoDescription: string;
  ogImage: string;
  showHeader: boolean;
  showFooter: boolean;
  showStickyBar: boolean;
  showVideo: boolean;
  showReviews: boolean;
  showFaq: boolean;
  showDelivery: boolean;
  showTrust: boolean;
  relatedProducts: RelatedProductsSettings;
};

const str = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : "");
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const httpsImg = (v: unknown) => { const s = str(v, 1000).trim(); return s.startsWith("https://") ? s : ""; };
const strList = (v: unknown, max = 24) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, max) : []);

export const DEFAULT_LANDING_SETTINGS: LandingPageSettings = {
  seoTitle: "",
  seoDescription: "",
  ogImage: "",
  showHeader: true,
  showFooter: true,
  showStickyBar: true,
  showVideo: true,
  showReviews: true,
  showFaq: true,
  showDelivery: true,
  showTrust: true,
  relatedProducts: {
    enabled: false,
    heading: "You May Also Like",
    mode: "same_category",
    categoryIds: [],
    productIds: [],
    limit: 4,
    layout: "grid",
  },
};

export function normalizeLandingSettings(v: unknown): LandingPageSettings {
  const o = obj(v);
  const rel = obj(o["relatedProducts"]);
  const mode: RelatedMode = rel["mode"] === "categories" || rel["mode"] === "manual" ? rel["mode"] : "same_category";
  return {
    seoTitle: str(o["seoTitle"], 100),
    seoDescription: str(o["seoDescription"], 200),
    ogImage: httpsImg(o["ogImage"]),
    showHeader: o["showHeader"] !== false,
    showFooter: o["showFooter"] !== false,
    showStickyBar: o["showStickyBar"] !== false,
    showVideo: o["showVideo"] !== false,
    showReviews: o["showReviews"] !== false,
    showFaq: o["showFaq"] !== false,
    showDelivery: o["showDelivery"] !== false,
    showTrust: o["showTrust"] !== false,
    relatedProducts: {
      enabled: rel["enabled"] === true,
      heading: str(rel["heading"], 120) || "You May Also Like",
      mode,
      categoryIds: strList(rel["categoryIds"], 20),
      productIds: strList(rel["productIds"], 24),
      limit: Math.min(24, Math.max(1, Math.round(Number(rel["limit"]) || 4))),
      layout: rel["layout"] === "carousel" ? "carousel" : "grid",
    },
  };
}

/** Resolves active, in-stock-or-available related products while excluding the primary product. */
export function pickRelatedProducts(
  cfg: RelatedProductsSettings,
  products: Product[],
  primaryProduct?: Product | undefined,
): Product[] {
  if (!cfg.enabled) return [];
  const active = products.filter((p) => p.is_active && p.id !== primaryProduct?.id);
  if (cfg.mode === "manual") {
    const byId = new Map(active.map((p) => [p.id, p]));
    return cfg.productIds.flatMap((id) => byId.get(id) ?? []).slice(0, cfg.limit);
  }
  if (cfg.mode === "categories") {
    if (!cfg.categoryIds.length) return [];
    const set = new Set(cfg.categoryIds);
    return active.filter((p) => p.category_id && set.has(p.category_id)).slice(0, cfg.limit);
  }
  // same_category
  if (!primaryProduct?.category_id) return [];
  return active.filter((p) => p.category_id === primaryProduct.category_id).slice(0, cfg.limit);
}

/** Returns whether a section type is permitted by page-level visibility toggles. */
export function isSectionAllowedBySettings(type: string, settings: LandingPageSettings): boolean {
  if (type === "video_showcase" && !settings.showVideo) return false;
  if (type === "reviews" && !settings.showReviews) return false;
  if (type === "faq" && !settings.showFaq) return false;
  if (type === "delivery_returns" && !settings.showDelivery) return false;
  if (type === "trust_payment" && !settings.showTrust) return false;
  return true;
}