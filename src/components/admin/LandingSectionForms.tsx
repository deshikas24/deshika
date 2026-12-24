import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, PlayCircle, Plus, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { catalogQuery } from "@/lib/catalog.queries";
import { uploadProductImage, uploadProductVideo } from "@/lib/product-admin.api";
import {
  videoEmbedUrl, type ProblemSolutionContent, type ProductHeroLayout, type ProductShowcaseContent, type VideoShowcaseContent,
} from "@/lib/landing";

const field = "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-ring sm:text-sm";
const label = "block text-sm font-medium";

export function ImagePicker({ title, value, onChange }: { title: string; value: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  async function upload(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > 5 * 1024 * 1024) { toast.error("Please choose a picture under 5 MB."); return; }
    setBusy(true);
    try { onChange(await uploadProductImage(f)); } catch { toast.error("The picture couldn't be uploaded."); } finally { setBusy(false); }
  }
  return (
    <div className={label}>
      {title}
      <div className="mt-1 flex flex-wrap items-center gap-3">
        {value ? <img src={value} alt="" className="h-20 w-32 rounded-lg border object-cover" /> : <div className="grid h-20 w-32 place-items-center rounded-lg bg-muted text-xs text-muted-foreground">No picture</div>}
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-full border px-3 text-sm hover:bg-muted">
          <ImagePlus className="size-4" />{busy ? "Uploading…" : value ? "Change picture" : "Upload picture"}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {value && <button type="button" onClick={() => onChange("")} className="text-sm text-destructive underline">Remove</button>}
      </div>
    </div>
  );
}

export function ProductShowcaseForm({ value: v, onChange }: { value: ProductShowcaseContent; onChange: (c: ProductShowcaseContent) => void }) {
  const products = useQuery(catalogQuery).data?.products ?? [];
  const [addingExtra, setAddingExtra] = useState(false);
  async function addExtraImage(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > 5 * 1024 * 1024) { toast.error("Please choose a picture under 5 MB."); return; }
    setAddingExtra(true);
    try {
      const url = await uploadProductImage(f);
      onChange({ ...v, extraImages: [...v.extraImages, url].slice(0, 8) });
    } catch { toast.error("The picture couldn't be uploaded."); }
    finally { setAddingExtra(false); }
  }
  return (
    <div className="space-y-3">
      <div>
        <span className={label}>Layout style (images and text are always separated)</span>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {([["split", "Split (Gallery left, info right)"], ["stacked", "Stacked"], ["centered", "Centered"]] as [ProductHeroLayout, string][]).map(([val, text]) => (
            <button key={val} type="button" onClick={() => onChange({ ...v, layout: val })}
              className={`min-h-9 rounded-full border px-3.5 text-xs font-medium transition ${v.layout === val ? "border-primary bg-tint text-primary" : "bg-background hover:bg-muted"}`}>
              {text}
            </button>
          ))}
        </div>
      </div>
      <label className={label}>
        Product override (leave empty to use the page's Primary Product)
        <select value={v.productId} onChange={(e) => onChange({ ...v, productId: e.target.value })} className={`${field} mt-1`}>
          <option value="">— Use page primary product —</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <ImagePicker title="Custom main photo (optional — product catalog photos are included automatically)" value={v.image} onChange={(image) => onChange({ ...v, image })} />
      <div className={label}>
        Extra gallery photos (optional)
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {v.extraImages.map((img, i) => (
            <div key={img} className="relative h-16 w-16 overflow-hidden rounded-lg border bg-muted/40">
              <img src={img} alt="" className="h-full w-full object-contain" />
              <button type="button" onClick={() => onChange({ ...v, extraImages: v.extraImages.filter((_, j) => j !== i) })} aria-label="Remove photo"
                className="absolute top-0.5 right-0.5 grid h-5 w-5 place-items-center rounded-full bg-background/90 text-destructive shadow"><Trash2 className="size-3" /></button>
            </div>
          ))}
          {v.extraImages.length < 8 && (
            <label className="inline-flex h-16 cursor-pointer items-center gap-1 rounded-lg border border-dashed px-3 text-xs text-muted-foreground hover:bg-muted">
              <Plus className="size-4" />{addingExtra ? "Uploading…" : "Add photo"}
              <input type="file" accept="image/*" className="sr-only" disabled={addingExtra} onChange={(e) => addExtraImage(e.target.files?.[0])} />
            </label>
          )}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Badge text<input value={v.badge} onChange={(e) => onChange({ ...v, badge: e.target.value })} placeholder="Featured Offer" className={`${field} mt-1`} /></label>
        <label className={label}>Main headline (optional override)<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} placeholder="Uses product name if empty" className={`${field} mt-1`} /></label>
      </div>
      <label className={label}>Short description (uses product description if empty)<textarea rows={3} value={v.mainDescription} onChange={(e) => onChange({ ...v, mainDescription: e.target.value })} className={`${field} mt-1`} /></label>
      <label className={label}>Highlight note (delivery, warranty or offer summary)<textarea rows={2} value={v.subDescription} onChange={(e) => onChange({ ...v, subDescription: e.target.value })} className={`${field} mt-1`} /></label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={label}>Add to Cart label<input value={v.addToCartLabel} onChange={(e) => onChange({ ...v, addToCartLabel: e.target.value })} className={`${field} mt-1`} /></label>
        <label className={label}>Buy Now label<input value={v.buyNowLabel} onChange={(e) => onChange({ ...v, buyNowLabel: e.target.value })} className={`${field} mt-1`} /></label>
        <label className={label}>Fallback link (if no product)<input value={v.fallbackLink} onChange={(e) => onChange({ ...v, fallbackLink: e.target.value })} placeholder="/shop" className={`${field} mt-1`} /></label>
      </div>
    </div>
  );
}

export function ProblemSolutionForm({ value: v, onChange }: { value: ProblemSolutionContent; onChange: (c: ProblemSolutionContent) => void }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Section heading<input value={v.heading} onChange={(e) => onChange({ ...v, heading: e.target.value })} className={`${field} mt-1`} /></label>
        <label className={label}>Section subheading<input value={v.subheading} onChange={(e) => onChange({ ...v, subheading: e.target.value })} className={`${field} mt-1`} /></label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-xl border p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-destructive">Problem side</p>
          <ImagePicker title="Problem picture" value={v.problemImage} onChange={(problemImage) => onChange({ ...v, problemImage })} />
          <label className={label}>Badge<input value={v.problemBadge} onChange={(e) => onChange({ ...v, problemBadge: e.target.value })} className={`${field} mt-1`} /></label>
          <label className={label}>Problem title<input value={v.problemTitle} onChange={(e) => onChange({ ...v, problemTitle: e.target.value })} className={`${field} mt-1`} /></label>
          <label className={label}>Problem description<textarea rows={4} value={v.problemBody} onChange={(e) => onChange({ ...v, problemBody: e.target.value })} className={`${field} mt-1`} /></label>
        </div>
        <div className="space-y-3 rounded-xl border p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-success">Solution side</p>
          <ImagePicker title="Solution picture" value={v.solutionImage} onChange={(solutionImage) => onChange({ ...v, solutionImage })} />
          <label className={label}>Badge<input value={v.solutionBadge} onChange={(e) => onChange({ ...v, solutionBadge: e.target.value })} className={`${field} mt-1`} /></label>
          <label className={label}>Solution title<input value={v.solutionTitle} onChange={(e) => onChange({ ...v, solutionTitle: e.target.value })} className={`${field} mt-1`} /></label>
          <label className={label}>Solution description<textarea rows={4} value={v.solutionBody} onChange={(e) => onChange({ ...v, solutionBody: e.target.value })} className={`${field} mt-1`} /></label>
        </div>
      </div>
    </div>
  );
}

export function VideoShowcaseForm({ value: v, onChange }: { value: VideoShowcaseContent; onChange: (c: VideoShowcaseContent) => void }) {
  const products = useQuery(catalogQuery).data?.products ?? [];
  const [uploading, setUploading] = useState(false);
  const valid = Boolean(videoEmbedUrl(v.youtubeUrl));
  async function uploadVideo(f: File | undefined) {
    if (!f) return;
    if (!["video/mp4", "video/webm", "video/quicktime"].includes(f.type) || f.size > 25 * 1024 * 1024) {
      toast.error("Please choose an MP4 or WebM video under 25 MB.");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadProductVideo(f);
      onChange({ ...v, videoUrl: url });
      toast.success("Video uploaded");
    } catch { toast.error("The video couldn't be uploaded."); }
    finally { setUploading(false); }
  }
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Badge<input value={v.badge} onChange={(e) => onChange({ ...v, badge: e.target.value })} placeholder="Watch in Action" className={`${field} mt-1`} /></label>
        <label className={label}>Video title<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
      </div>
      <label className={label}>Short video description<input value={v.subtitle} onChange={(e) => onChange({ ...v, subtitle: e.target.value })} className={`${field} mt-1`} /></label>
      <div className="rounded-xl border bg-muted/30 p-3 space-y-3">
        <div className={label}>
          Upload MP4 / WebM video <span className="font-normal text-muted-foreground">(up to 25 MB)</span>
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border bg-background px-3.5 text-sm hover:bg-muted">
              <Video className="size-4 text-primary" />{uploading ? "Uploading…" : v.videoUrl ? "Replace video" : "Upload video"}
              <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" disabled={uploading} onChange={(e) => uploadVideo(e.target.files?.[0])} />
            </label>
            {v.videoUrl && (
              <>
                <span className="text-xs font-medium text-success">Video uploaded</span>
                <button type="button" onClick={() => onChange({ ...v, videoUrl: "" })} className="text-xs text-destructive underline">Remove</button>
              </>
            )}
          </div>
        </div>
        {v.videoUrl && <ImagePicker title="Poster thumbnail image (optional)" value={v.posterImage} onChange={(posterImage) => onChange({ ...v, posterImage })} />}
      </div>
      <label className={label}>
        Or paste a YouTube / Vimeo link
        <input value={v.youtubeUrl} onChange={(e) => onChange({ ...v, youtubeUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=... or https://vimeo.com/..." className={`${field} mt-1`} />
        <span className={`mt-1 inline-flex items-center gap-1 text-xs font-normal ${v.youtubeUrl && !valid ? "text-destructive" : "text-muted-foreground"}`}>
          <PlayCircle className="size-3.5" />
          {!v.youtubeUrl ? "Supports YouTube, Shorts, and Vimeo links." : valid ? "Valid video link — embeds automatically." : "That link doesn't look like a YouTube or Vimeo URL."}
        </span>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={v.showActions} onChange={(e) => onChange({ ...v, showActions: e.target.checked })} className="size-4" />
        <span>Show Add to Cart / Buy Now buttons below the video</span>
      </label>
      {v.showActions && (
        <>
          <label className={label}>
            Product override (leave empty to use page Primary Product)
            <select value={v.productId} onChange={(e) => onChange({ ...v, productId: e.target.value })} className={`${field} mt-1`}>
              <option value="">— Use page primary product —</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={label}>Add to Cart label<input value={v.addToCartLabel} onChange={(e) => onChange({ ...v, addToCartLabel: e.target.value })} className={`${field} mt-1`} /></label>
            <label className={label}>Buy Now label<input value={v.buyNowLabel} onChange={(e) => onChange({ ...v, buyNowLabel: e.target.value })} className={`${field} mt-1`} /></label>
            <label className={label}>Fallback link<input value={v.ctaLink} onChange={(e) => onChange({ ...v, ctaLink: e.target.value })} placeholder="/shop" className={`${field} mt-1`} /></label>
          </div>
        </>
      )}
    </div>
  );
}