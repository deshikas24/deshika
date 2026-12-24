import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Plus, Star, Trash2 } from "lucide-react";
import { MAX_PRODUCT_IMAGES, makePrimary } from "@/lib/category-admin";

export type ImageSlot = { url: string; file?: File };
import { supabase } from "@/lib/supabase/client";
import type { Product, Variant } from "@/lib/catalog";
import { normalizeFaqs, normalizeFeatures } from "@/lib/product-extras";
import { SEO_DESCRIPTION_MAX, SEO_TITLE_MAX } from "@/lib/seo";
import { IMAGE_TYPES, validateImageFile, validateProductForm, validateVariants, type FieldErrors, type VariantPayload, type VariantRow, type ProductFormValues, type ProductPayload } from "@/lib/product-admin";

const field = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";

export function ProductForm({ product, variants: initialVariants = [], submitLabel, onSubmit }: {
  product?: Product;
  variants?: Variant[];
  submitLabel: string;
  onSubmit: (data: ProductPayload, images: ImageSlot[], variants: VariantPayload[]) => Promise<void>;
}) {
  const categories = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, name").order("sort_order").order("name");
      if (error) throw error;
      return data;
    },
  });
  const [values, setValues] = useState<ProductFormValues>({
    name: product?.name ?? "",
    description: product?.description ?? "",
    price: product ? String(product.price) : "",
    stock: product ? String(product.stock) : "0",
    categoryId: product?.category_id ?? "",
    status: product && !product.is_active ? "draft" : "active",
    seoTitle: product?.seo_title ?? "",
    seoDescription: product?.seo_description ?? "",
    flashSaleEnd: toLocalInput(product?.flash_sale_end_time),
    videoUrl: product?.video_url ?? "",
    featuresText: normalizeFeatures(product?.features).join("\n"),
    faqs: normalizeFaqs(product?.faqs),
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [variants, setVariants] = useState<VariantRow[]>(initialVariants.map((v) => ({ id: v.id, size: v.size ?? "", color: v.color ?? "", price: v.price == null ? "" : String(v.price), stock: String(v.stock) })));
  const [variantError, setVariantError] = useState<string>();
  const setVariant = (i: number, patch: Partial<VariantRow>) => setVariants((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const [images, setImages] = useState<ImageSlot[]>((product?.images ?? []).map((url) => ({ url })));
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>();

  const set = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  function addFiles(list: FileList | File[] | null | undefined) {
    if (!list) return;
    const room = MAX_PRODUCT_IMAGES - images.length;
    let problem: string | null = null;
    const ok: ImageSlot[] = [];
    for (const f of Array.from(list)) {
      const p = validateImageFile(f);
      if (p) { problem = p; continue; }
      if (ok.length >= room) { problem = `You can add up to ${MAX_PRODUCT_IMAGES} images.`; break; }
      ok.push({ url: URL.createObjectURL(f), file: f });
    }
    setErrors((e) => ({ ...e, image: problem ?? undefined }));
    if (ok.length) setImages((cur) => [...cur, ...ok]);
  }
  const removeImage = (i: number) => setImages((cur) => { const it = cur[i]; if (it?.file) URL.revokeObjectURL(it.url); return cur.filter((_, j) => j !== i); });
  const moveImage = (i: number, d: -1 | 1) => setImages((cur) => { const j = i + d; if (j < 0 || j >= cur.length) return cur; const n = cur.slice(); [n[i], n[j]] = [n[j] as ImageSlot, n[i] as ImageSlot]; return n; });
  useEffect(() => () => { images.forEach((it) => it.file && URL.revokeObjectURL(it.url)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(undefined);
    const result = validateProductForm(values);
    const opts = validateVariants(variants);
    setVariantError(opts.ok ? undefined : opts.error);
    if (!result.ok) { setErrors((prev) => ({ image: prev.image, ...result.errors })); return; }
    if (!opts.ok) return;
    setErrors({});
    setSaving(true);
    try { await onSubmit(result.data, images, opts.data); }
    catch (err) { setFormError(err instanceof Error ? err.message : "Something went wrong."); }
    finally { setSaving(false); }
  }

  const err = (k: keyof FieldErrors) => errors[k] && <p className="mt-1 text-xs text-destructive">{errors[k]}</p>;

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-5 rounded-xl border bg-card p-5 shadow-sm lg:col-span-2">
        <div>
          <label htmlFor="name" className="mb-1 block text-sm font-semibold">Product name</label>
          <input id="name" className={field} value={values.name} onChange={(e) => set("name", e.target.value)} maxLength={150} />
          {err("name")}
        </div>
        <div>
          <label htmlFor="description" className="mb-1 block text-sm font-semibold">Description</label>
          <textarea id="description" rows={6} className={field} value={values.description} onChange={(e) => set("description", e.target.value)} maxLength={5000} />
          {err("description")}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="price" className="mb-1 block text-sm font-semibold">Price (BDT)</label>
            <input id="price" inputMode="decimal" className={field} value={values.price} onChange={(e) => set("price", e.target.value)} placeholder="1250" />
            {err("price")}
          </div>
          <div>
            <label htmlFor="stock" className="mb-1 block text-sm font-semibold">Stock quantity</label>
            <input id="stock" inputMode="numeric" className={field} value={values.stock} onChange={(e) => set("stock", e.target.value)} />
            {err("stock")}
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className="mb-1 block text-sm font-semibold">Category</label>
            <select id="category" className={field} value={values.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">No category</option>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {categories.isError && <p className="mt-1 text-xs text-destructive">Categories couldn't load.</p>}
            {err("categoryId")}
          </div>
          <div>
            <label htmlFor="status" className="mb-1 block text-sm font-semibold">Status</label>
            <select id="status" className={field} value={values.status} onChange={(e) => set("status", e.target.value as ProductFormValues["status"])}>
              <option value="active">Active — visible in the shop</option>
              <option value="draft">Draft — hidden from the shop</option>
            </select>
            {err("status")}
          </div>
        </div>
        <div className="space-y-3 border-t pt-5">
          <div><p className="text-sm font-semibold">Options (size / colour)</p><p className="text-xs text-muted-foreground">Optional. When you add options, shoppers must pick one, and each option has its own stock. Leave price empty to use the main price.</p></div>
          {variants.map((v, i) => (
            <div key={v.id ?? `new-${i}`} className="grid grid-cols-2 gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-end">
              <label className="text-xs font-medium">Size<input className={field} value={v.size} maxLength={30} placeholder="M" onChange={(e) => setVariant(i, { size: e.target.value })} /></label>
              <label className="text-xs font-medium">Colour<input className={field} value={v.color} maxLength={30} placeholder="Red" onChange={(e) => setVariant(i, { color: e.target.value })} /></label>
              <label className="text-xs font-medium">Stock<input className={field} inputMode="numeric" value={v.stock} onChange={(e) => setVariant(i, { stock: e.target.value })} /></label>
              <label className="text-xs font-medium">Price (optional)<input className={field} inputMode="decimal" value={v.price} placeholder={values.price} onChange={(e) => setVariant(i, { price: e.target.value })} /></label>
              <button type="button" aria-label={`Remove option ${i + 1}`} onClick={() => setVariants((rows) => rows.filter((_, j) => j !== i))} className="col-span-2 inline-flex h-10 items-center justify-center rounded-lg border text-destructive hover:bg-destructive/10 sm:col-span-1 sm:w-10"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          {variantError && <p className="text-xs text-destructive">{variantError}</p>}
          <button type="button" onClick={() => setVariants((rows) => [...rows, { size: "", color: "", price: "", stock: "0" }])} className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-medium hover:bg-muted"><Plus className="h-4 w-4" />Add option</button>
        </div>
        <div className="space-y-2 border-t pt-5">
          <label htmlFor="flashSaleEnd" className="block text-sm font-semibold">Flash sale ends</label>
          <p className="text-xs text-muted-foreground">Optional. Shows a countdown on the product until this time. Set a "Compare at" price to show the discount.</p>
          <div className="flex flex-wrap gap-2"><input id="flashSaleEnd" type="datetime-local" className={`${field} max-w-xs`} value={values.flashSaleEnd ?? ""} onChange={(e) => set("flashSaleEnd", e.target.value)} />{values.flashSaleEnd && <Button type="button" variant="outline" onClick={() => set("flashSaleEnd", "")}>Clear</Button>}</div>
          {err("flashSaleEnd")}
        </div>
        <div className="space-y-4 border-t pt-5">
          <div><p className="text-sm font-semibold">Product page extras</p><p className="text-xs text-muted-foreground">Optional. Empty sections are hidden on the product page.</p></div>
          <div>
            <label htmlFor="videoUrl" className="mb-1 block text-sm font-semibold">YouTube review video</label>
            <input id="videoUrl" className={field} value={values.videoUrl ?? ""} onChange={(e) => set("videoUrl", e.target.value)} placeholder="https://www.youtube.com/watch?v=..." />
            {err("videoUrl")}
          </div>
          <div>
            <label htmlFor="featuresText" className="mb-1 block text-sm font-semibold">Key features <span className="font-normal text-muted-foreground">(one per line)</span></label>
            <textarea id="featuresText" rows={4} className={field} value={values.featuresText ?? ""} onChange={(e) => set("featuresText", e.target.value)} placeholder={"100% cotton\nMachine washable"} />
          </div>
          <div className="space-y-3">
            <p className="text-sm font-semibold">FAQ</p>
            {(values.faqs ?? []).map((f, i) => (
              <div key={i} className="space-y-2 rounded-lg border p-3">
                <input aria-label={`Question ${i + 1}`} className={field} value={f.question} placeholder="Question" onChange={(e) => set("faqs", (values.faqs ?? []).map((x, j) => j === i ? { ...x, question: e.target.value } : x))} />
                <textarea aria-label={`Answer ${i + 1}`} rows={2} className={field} value={f.answer} placeholder="Answer" onChange={(e) => set("faqs", (values.faqs ?? []).map((x, j) => j === i ? { ...x, answer: e.target.value } : x))} />
                <button type="button" onClick={() => set("faqs", (values.faqs ?? []).filter((_, j) => j !== i))} className="inline-flex items-center gap-1 text-xs font-medium text-destructive"><Trash2 className="h-3.5 w-3.5" />Remove</button>
              </div>
            ))}
            <button type="button" onClick={() => set("faqs", [...(values.faqs ?? []), { question: "", answer: "" }])} className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-medium hover:bg-muted"><Plus className="h-4 w-4" />Add question</button>
          </div>
        </div>
        <div className="space-y-4 border-t pt-5">
          <div><p className="text-sm font-semibold">Search engine (SEO)</p><p className="text-xs text-muted-foreground">Optional. Leave empty to use the product name and description on Google and social shares.</p></div>
          <div>
            <label htmlFor="seoTitle" className="mb-1 flex justify-between text-sm font-semibold">SEO title<span className="font-normal text-muted-foreground">{values.seoTitle.length}/{SEO_TITLE_MAX}</span></label>
            <input id="seoTitle" className={field} value={values.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} maxLength={SEO_TITLE_MAX} placeholder={values.name ? `${values.name} — Comfort Z` : ""} />
            {err("seoTitle")}
          </div>
          <div>
            <label htmlFor="seoDescription" className="mb-1 flex justify-between text-sm font-semibold">SEO description<span className="font-normal text-muted-foreground">{values.seoDescription.length}/{SEO_DESCRIPTION_MAX}</span></label>
            <textarea id="seoDescription" rows={3} className={field} value={values.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} maxLength={SEO_DESCRIPTION_MAX} />
            {err("seoDescription")}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-xl border bg-card p-5 shadow-sm">
          <p className="mb-1 text-sm font-semibold">Product images <span className="font-normal text-muted-foreground">({images.length}/{MAX_PRODUCT_IMAGES})</span></p>
          <p className="mb-3 text-xs text-muted-foreground">The first image (Primary) is shown on product cards.</p>
          {images.length > 0 && <ul className="mb-3 grid grid-cols-2 gap-2">
            {images.map((it, i) => <li key={it.url} className={`relative overflow-hidden rounded-lg border ${i === 0 ? "ring-2 ring-primary" : ""}`}>
              <img src={it.url} alt={`Product image ${i + 1}`} className="aspect-square w-full object-cover" />
              {i === 0 && <span className="absolute left-1 top-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">Primary</span>}
              <div className="absolute inset-x-1 bottom-1 flex justify-between gap-1">
                <span className="flex gap-1">
                  <button type="button" aria-label="Move left" disabled={i === 0} onClick={() => moveImage(i, -1)} className="grid size-7 place-items-center rounded-full bg-card/90 shadow disabled:opacity-40"><ArrowLeft className="size-3.5" /></button>
                  <button type="button" aria-label="Move right" disabled={i === images.length - 1} onClick={() => moveImage(i, 1)} className="grid size-7 place-items-center rounded-full bg-card/90 shadow disabled:opacity-40"><ArrowRight className="size-3.5" /></button>
                </span>
                <span className="flex gap-1">
                  {i > 0 && <button type="button" aria-label="Make primary" onClick={() => setImages((cur) => makePrimary(cur, i))} className="grid size-7 place-items-center rounded-full bg-card/90 shadow"><Star className="size-3.5" /></button>}
                  <button type="button" aria-label="Delete image" onClick={() => removeImage(i)} className="grid size-7 place-items-center rounded-full bg-card/90 text-destructive shadow"><Trash2 className="size-3.5" /></button>
                </span>
              </div>
            </li>)}
          </ul>}
          {images.length < MAX_PRODUCT_IMAGES && <label
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center text-sm text-muted-foreground hover:border-primary ${dragging ? "border-primary bg-primary/10" : "border-input bg-muted/40"}`}>
            <ImagePlus className="mb-2 h-8 w-8" />Drag images here or click to choose
            <input type="file" multiple accept={IMAGE_TYPES.join(",")} className="sr-only" aria-label="Upload product images" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          </label>}
          <p className="mt-2 text-xs text-muted-foreground">JPG, PNG, WebP or GIF, up to 5 MB each.</p>
          {err("image")}
        </div>
        {formError && <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{formError}</p>}
        <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-brand px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}{saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
