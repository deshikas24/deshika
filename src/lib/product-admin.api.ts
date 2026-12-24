import { supabase } from "@/lib/supabase/client";
import { PRODUCT_IMAGE_BUCKET, slugify, storagePathFromUrl, type ProductPayload } from "./product-admin";

export async function uploadProductImage(file: File) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "jpg";
  const path = `products/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("The image couldn't be uploaded.");
  return supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}

export const PRODUCT_VIDEO_BUCKET = "product-videos";

export async function uploadProductVideo(file: File) {
  const ext = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "mp4";
  const path = `landing/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(PRODUCT_VIDEO_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("The video couldn't be uploaded.");
  return supabase.storage.from(PRODUCT_VIDEO_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function removeStoredImages(urls: string[]) {
  const paths = urls.map(storagePathFromUrl).filter((p): p is string => !!p);
  if (paths.length) await supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove(paths);
}

export async function createProduct(data: ProductPayload, images: string[]) {
  const base = slugify(data.name);
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const { data: row, error } = await supabase.from("products").insert({ ...data, slug, images }).select("id").single();
    if (!error) return row.id;
    if (error.code !== "23505") throw new Error("The product couldn't be saved.");
  }
  throw new Error("The product couldn't be saved.");
}

export async function updateProduct(id: string, data: ProductPayload, images: string[]) {
  const { error } = await supabase.from("products").update({ ...data, images }).eq("id", id);
  if (error) throw new Error("The product couldn't be saved.");
}

export async function deleteProduct(id: string, images: string[]) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw new Error("The product couldn't be deleted.");
  await removeStoredImages(images).catch(() => undefined);
}

/** Replaces a product's options: removed rows are deleted, others updated or added. */
export async function saveVariants(productId: string, rows: import("./product-admin").VariantPayload[], previousIds: string[]) {
  const keep = new Set(rows.flatMap((r) => (r.id ? [r.id] : [])));
  const removed = previousIds.filter((id) => !keep.has(id));
  if (removed.length) {
    const { error } = await supabase.from("product_variants").delete().in("id", removed);
    if (error) throw new Error("The product options couldn't be saved.");
  }
  for (const { id, ...r } of rows) {
    const { error } = id
      ? await supabase.from("product_variants").update(r).eq("id", id).eq("product_id", productId)
      : await supabase.from("product_variants").insert({ ...r, product_id: productId });
    if (error) throw new Error("The product options couldn't be saved.");
  }
}

/** Uploads new images in order; returns final URLs and the uploaded ones (for cleanup on failure). */
export async function resolveImageSlots(slots: { url: string; file?: File }[]) {
  const uploaded: string[] = [];
  try {
    const urls: string[] = [];
    for (const s of slots) {
      if (s.file) { const u = await uploadProductImage(s.file); uploaded.push(u); urls.push(u); }
      else urls.push(s.url);
    }
    return { urls, uploaded };
  } catch (e) {
    await removeStoredImages(uploaded).catch(() => undefined);
    throw e;
  }
}
