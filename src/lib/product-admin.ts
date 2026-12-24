import { SEO_DESCRIPTION_MAX, SEO_TITLE_MAX } from "./seo";
import { featuresFromText, normalizeFaqs, youtubeEmbedUrl, type Faq } from "./product-extras";
export const PRODUCT_IMAGE_BUCKET = "product-images";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

export type ProductFormValues = {
  name: string;
  description: string;
  price: string;
  stock: string;
  categoryId: string;
  status: "active" | "draft";
  seoTitle: string;
  seoDescription: string;
  /** datetime-local value in the shop owner's time, empty for no sale. */
  flashSaleEnd?: string;
  videoUrl?: string;
  /** One feature per line. */
  featuresText?: string;
  faqs?: Faq[];
};

export type ProductPayload = {
  name: string;
  description: string | null;
  price: number;
  stock: number;
  category_id: string | null;
  is_active: boolean;
  seo_title: string | null;
  seo_description: string | null;
  flash_sale_end_time?: string | null;
  video_url?: string | null;
  features?: string[];
  faqs?: Faq[];
};

export type FieldErrors = Partial<Record<keyof ProductFormValues | "image", string | undefined>>;

export function validateProductForm(values: ProductFormValues):
  | { ok: true; data: ProductPayload }
  | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  const description = values.description.trim();
  if (!name) errors.name = "Product name is required.";
  else if (name.length > 150) errors.name = "Keep the name under 150 characters.";
  if (description.length > 5000) errors.description = "Keep the description under 5,000 characters.";

  const priceText = values.price.trim();
  const price = Number(priceText);
  if (!priceText || !/^\d+(\.\d{1,2})?$/.test(priceText) || !Number.isFinite(price)) errors.price = "Enter a price in BDT, like 1250 or 1250.50.";
  else if (price > 10_000_000) errors.price = "Price is too high.";

  const stockText = values.stock.trim();
  const stock = Number(stockText);
  if (!stockText || !/^\d+$/.test(stockText)) errors.stock = "Stock must be a whole number (0 or more).";
  else if (stock > 1_000_000) errors.stock = "Stock is too high.";

  if (values.categoryId && !/^[0-9a-f-]{36}$/i.test(values.categoryId)) errors.categoryId = "Choose a valid category.";
  const seoTitle = (values.seoTitle ?? "").trim();
  const seoDescription = (values.seoDescription ?? "").trim();
  if (seoTitle.length > SEO_TITLE_MAX) errors.seoTitle = `Keep the SEO title under ${SEO_TITLE_MAX} characters.`;
  if (seoDescription.length > SEO_DESCRIPTION_MAX) errors.seoDescription = `Keep the SEO description under ${SEO_DESCRIPTION_MAX} characters.`;
  const flashText = (values.flashSaleEnd ?? "").trim();
  const flashDate = flashText ? new Date(flashText) : null;
  if (flashDate && Number.isNaN(flashDate.getTime())) errors.flashSaleEnd = "Choose a valid date and time.";
  const videoUrl = (values.videoUrl ?? "").trim();
  if (videoUrl && !youtubeEmbedUrl(videoUrl)) errors.videoUrl = "Paste a YouTube video link, like https://youtu.be/abc123.";
  if (values.status !== "active" && values.status !== "draft") errors.status = "Choose Active or Draft.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: { name, description: description || null, price, stock, category_id: values.categoryId || null, is_active: values.status === "active", seo_title: seoTitle || null, seo_description: seoDescription || null, flash_sale_end_time: flashDate && !Number.isNaN(flashDate.getTime()) ? flashDate.toISOString() : null, video_url: videoUrl || null, features: featuresFromText(values.featuresText ?? ""), faqs: normalizeFaqs(values.faqs ?? []) },
  };
}

export function validateImageFile(file: { type: string; size: number }): string | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return "Use a JPG, PNG, WebP or GIF image.";
  if (file.size > MAX_IMAGE_BYTES) return "Image must be 5 MB or smaller.";
  return null;
}

export function slugify(name: string) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  return base || "product";
}

/** Returns the file path inside our bucket for a public URL, or null if the URL is from elsewhere. */
export function storagePathFromUrl(url: string) {
  const marker = `/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/`;
  const at = url.indexOf(marker);
  return at === -1 ? null : decodeURIComponent(url.slice(at + marker.length));
}

export type VariantRow = { id?: string | undefined; size: string; color: string; price: string; stock: string };
export type VariantPayload = { id?: string | undefined; size: string | null; color: string | null; price: number | null; stock: number; sort_order: number };
/** Each option needs a size or colour, whole-number stock, an optional price, and must be unique. */
export function validateVariants(rows: VariantRow[]): { ok: true; data: VariantPayload[] } | { ok: false; error: string } {
  if (rows.length > 50) return { ok: false, error: "Up to 50 options per product." };
  const seen = new Set<string>();
  const data: VariantPayload[] = [];
  for (const [i, r] of rows.entries()) {
    const size = r.size.trim(), color = r.color.trim(), n = i + 1;
    if (!size && !color) return { ok: false, error: `Option ${n}: enter a size or a colour.` };
    if (size.length > 30 || color.length > 30) return { ok: false, error: `Option ${n}: size and colour can be up to 30 characters.` };
    const key = `${size.toLowerCase()}|${color.toLowerCase()}`;
    if (seen.has(key)) return { ok: false, error: `Option ${n} is a duplicate.` };
    seen.add(key);
    if (!/^\d+$/.test(r.stock.trim()) || Number(r.stock) > 1_000_000) return { ok: false, error: `Option ${n}: stock must be a whole number.` };
    let price: number | null = null;
    if (r.price.trim()) {
      price = Number(r.price);
      if (!Number.isFinite(price) || price < 0 || price > 10_000_000) return { ok: false, error: `Option ${n}: price must be a number from 0.` };
      price = Math.round(price * 100) / 100;
    }
    data.push({ id: r.id, size: size || null, color: color || null, price, stock: Number(r.stock), sort_order: i });
  }
  return { ok: true, data };
}
