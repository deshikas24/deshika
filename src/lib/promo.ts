export type PromoSettings = { enabled: boolean; title: string; text: string; imageUrl: string | null; buttonLabel: string; buttonLink: string };
export const PROMO_KEY = "promo";
export const PROMO_SEEN_KEY = "comfortz-promo-seen";
export const PROMO_DELAY_MS = 3000;
export const DEFAULT_PROMO: PromoSettings = { enabled: false, title: "", text: "", imageUrl: null, buttonLabel: "", buttonLink: "" };

/** Only same-site paths ("/shop") or https links are allowed as the button target. */
export function safeLink(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = v.trim().slice(0, 300);
  if (/^\/(?!\/)/.test(s) || /^https:\/\//.test(s)) return s;
  return "";
}
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function normalizePromo(raw: unknown): PromoSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const img = typeof r["imageUrl"] === "string" && r["imageUrl"].startsWith("https://") ? r["imageUrl"].slice(0, 500) : null;
  return { enabled: r["enabled"] === true, title: text(r["title"], 80), text: text(r["text"], 300), imageUrl: img, buttonLabel: text(r["buttonLabel"], 40), buttonLink: safeLink(r["buttonLink"]) };
}

/** Show only when switched on, there's something to show, and it hasn't been seen this session. */
export const shouldShowPromo = (p: PromoSettings, seen: boolean) => p.enabled && !seen && !!(p.title || p.text || p.imageUrl);
