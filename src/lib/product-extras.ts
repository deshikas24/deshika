export type Faq = { question: string; answer: string };

/** Turns a YouTube watch/short/embed link into a privacy-friendly embed URL, or null if it isn't YouTube. */
export function youtubeEmbedUrl(url: string | null | undefined): string | null {
  const text = (url ?? "").trim();
  if (!text) return null;
  let u: URL;
  try { u = new URL(text); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else { const m = u.pathname.match(/^\/(embed|shorts|live)\/([^/]+)/); id = m?.[2] ?? null; }
  }
  return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

export function normalizeFeatures(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean).slice(0, 20);
}

export function featuresFromText(text: string): string[] {
  return normalizeFeatures(text.split("\n"));
}

export function normalizeFaqs(value: unknown): Faq[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((x) => {
    if (!x || typeof x !== "object") return [];
    const q = String((x as Record<string, unknown>)["question"] ?? "").trim();
    const a = String((x as Record<string, unknown>)["answer"] ?? "").trim();
    return q && a ? [{ question: q.slice(0, 300), answer: a.slice(0, 2000) }] : [];
  }).slice(0, 20);
}
