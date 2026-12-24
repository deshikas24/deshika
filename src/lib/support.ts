export type SupportSettings = { phone: string; whatsapp: string; facebookUrl: string; instagramUrl: string; youtubeUrl: string; tiktokUrl: string };
export const SUPPORT_KEY = "support";
export const DEFAULT_SUPPORT: SupportSettings = { phone: "", whatsapp: "", facebookUrl: "", instagramUrl: "", youtubeUrl: "", tiktokUrl: "" };

/** Keeps digits and one leading +; empty when too short to be a real number. */
export function cleanPhone(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = v.trim();
  const digits = s.replace(/\D/g, "").slice(0, 15);
  if (digits.length < 6) return "";
  return (s.startsWith("+") ? "+" : "") + digits;
}

/** Only https Facebook / Messenger links are allowed. */
export function cleanFacebook(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = v.trim().slice(0, 300);
  try {
    const u = new URL(s);
    if (u.protocol !== "https:") return "";
    return /(^|\.)(facebook\.com|fb\.com|m\.me|messenger\.com)$/.test(u.hostname) ? s : "";
  } catch { return ""; }
}

/** https link on the given site only. */
export function cleanSocial(v: unknown, host: RegExp): string {
  if (typeof v !== "string") return "";
  const s = v.trim().slice(0, 300);
  try { const u = new URL(s); return u.protocol === "https:" && host.test(u.hostname) ? s : ""; } catch { return ""; }
}

export function normalizeSupport(raw: unknown): SupportSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    phone: cleanPhone(r["phone"]), whatsapp: cleanPhone(r["whatsapp"]), facebookUrl: cleanFacebook(r["facebookUrl"]),
    instagramUrl: cleanSocial(r["instagramUrl"], /(^|\.)instagram\.com$/), youtubeUrl: cleanSocial(r["youtubeUrl"], /(^|\.)(youtube\.com|youtu\.be)$/), tiktokUrl: cleanSocial(r["tiktokUrl"], /(^|\.)tiktok\.com$/),
  };
}

/** WhatsApp needs an international number; local BD numbers (01…) get the 880 prefix. */
export function whatsappLink(num: string): string {
  let d = num.replace(/\D/g, "");
  if (d.startsWith("01") && d.length === 11) d = "88" + d;
  return `https://wa.me/${d}`;
}
