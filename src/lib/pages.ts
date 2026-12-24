import { slugify } from "./product-admin";
export const PAGE_TAGS = ["h2", "h3", "p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "a", "blockquote"];
export type PageInput = { title: string; slug: string; content: string };
/** Slug defaults from the title; returns a user-facing problem or null. */
export function validatePage(p: PageInput): { ok: true; slug: string } | { ok: false; error: string } {
  if (!p.title.trim() || p.title.trim().length > 120) return { ok: false, error: "Enter a title (up to 120 characters)." };
  const slug = slugify(p.slug.trim() || p.title).slice(0, 80).replace(/-+$/, "");
  if (!slug) return { ok: false, error: "Enter a web address using letters and numbers." };
  if (p.content.length > 100_000) return { ok: false, error: "The page is too long." };
  return { ok: true, slug };
}
