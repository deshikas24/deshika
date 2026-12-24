import { Plus, Trash2 } from "lucide-react";
import {
  BENEFIT_ICONS, ICON_LABELS,
  type DeliveryReturnsContent, type FaqContent, type ImageTextContent, type ProductDetailsContent, type TrustPaymentContent,
} from "@/lib/landing";
import { ImagePicker } from "./LandingSectionForms";

const field = "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-ring sm:text-sm";
const label = "block text-sm font-medium";

export function ProductDetailsForm({ value: v, onChange }: { value: ProductDetailsContent; onChange: (c: ProductDetailsContent) => void }) {
  const setList = (key: "features" | "whatsIncluded", i: number, val: string) =>
    onChange({ ...v, [key]: v[key].map((item, j) => (j === i ? val : item)) });
  const setSpec = (i: number, patch: { label?: string; value?: string }) =>
    onChange({ ...v, specs: v.specs.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">Leave any subsection empty to hide it on the live page.</p>
      <div className="space-y-2 rounded-xl border p-3">
        <label className={label}>Overview heading<input value={v.overviewTitle} onChange={(e) => onChange({ ...v, overviewTitle: e.target.value })} className={`${field} mt-1`} /></label>
        <label className={label}>Product overview<textarea rows={4} value={v.overviewBody} onChange={(e) => onChange({ ...v, overviewBody: e.target.value })} placeholder="Describe what makes this product useful and reliable…" className={`${field} mt-1`} /></label>
      </div>

      <div className="space-y-2 rounded-xl border p-3">
        <label className={label}>Key features heading<input value={v.featuresTitle} onChange={(e) => onChange({ ...v, featuresTitle: e.target.value })} className={`${field} mt-1`} /></label>
        {v.features.map((f, i) => (
          <div key={i} className="flex gap-2">
            <input value={f} onChange={(e) => setList("features", i, e.target.value)} placeholder={`Feature ${i + 1}`} className={field} />
            <button type="button" onClick={() => onChange({ ...v, features: v.features.filter((_, j) => j !== i) })} aria-label="Remove feature" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border text-destructive"><Trash2 className="size-4" /></button>
          </div>
        ))}
        {v.features.length < 12 && (
          <button type="button" onClick={() => onChange({ ...v, features: [...v.features, ""] })} className="inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs hover:bg-muted"><Plus className="size-3.5" />Add feature</button>
        )}
      </div>

      <div className="space-y-2 rounded-xl border p-3">
        <label className={label}>Specifications heading<input value={v.specsTitle} onChange={(e) => onChange({ ...v, specsTitle: e.target.value })} className={`${field} mt-1`} /></label>
        {v.specs.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <input value={r.label} onChange={(e) => setSpec(i, { label: e.target.value })} placeholder="e.g. Battery" className={field} />
            <input value={r.value} onChange={(e) => setSpec(i, { value: e.target.value })} placeholder="e.g. 10,000 mAh" className={field} />
            <button type="button" onClick={() => onChange({ ...v, specs: v.specs.filter((_, j) => j !== i) })} aria-label="Remove specification" className="grid h-10 w-10 place-items-center rounded-md border text-destructive"><Trash2 className="size-4" /></button>
          </div>
        ))}
        {v.specs.length < 16 && (
          <button type="button" onClick={() => onChange({ ...v, specs: [...v.specs, { label: "", value: "" }] })} className="inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs hover:bg-muted"><Plus className="size-3.5" />Add spec row</button>
        )}
      </div>

      <div className="space-y-2 rounded-xl border p-3">
        <label className={label}>How to use heading<input value={v.howToUseTitle} onChange={(e) => onChange({ ...v, howToUseTitle: e.target.value })} className={`${field} mt-1`} /></label>
        <label className={label}>Instructions<textarea rows={3} value={v.howToUse} onChange={(e) => onChange({ ...v, howToUse: e.target.value })} placeholder="Step 1… Step 2…" className={`${field} mt-1`} /></label>
      </div>

      <div className="space-y-2 rounded-xl border p-3">
        <label className={label}>What's included heading<input value={v.whatsIncludedTitle} onChange={(e) => onChange({ ...v, whatsIncludedTitle: e.target.value })} className={`${field} mt-1`} /></label>
        {v.whatsIncluded.map((item, i) => (
          <div key={i} className="flex gap-2">
            <input value={item} onChange={(e) => setList("whatsIncluded", i, e.target.value)} placeholder={`Box item ${i + 1}`} className={field} />
            <button type="button" onClick={() => onChange({ ...v, whatsIncluded: v.whatsIncluded.filter((_, j) => j !== i) })} aria-label="Remove box item" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border text-destructive"><Trash2 className="size-4" /></button>
          </div>
        ))}
        {v.whatsIncluded.length < 12 && (
          <button type="button" onClick={() => onChange({ ...v, whatsIncluded: [...v.whatsIncluded, ""] })} className="inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs hover:bg-muted"><Plus className="size-3.5" />Add item</button>
        )}
      </div>
    </div>
  );
}

export function ImageTextForm({ value: v, onChange }: { value: ImageTextContent; onChange: (c: ImageTextContent) => void }) {
  return (
    <div className="space-y-3">
      <ImagePicker title="Section image" value={v.image} onChange={(image) => onChange({ ...v, image })} />
      <div className="flex flex-wrap gap-2">
        {(["left", "right"] as const).map((pos) => (
          <button key={pos} type="button" onClick={() => onChange({ ...v, imagePosition: pos })}
            className={`min-h-9 rounded-full border px-3.5 text-xs font-medium ${v.imagePosition === pos ? "border-primary bg-tint text-primary" : "hover:bg-muted"}`}>
            Image on {pos}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Badge (optional)<input value={v.badge} onChange={(e) => onChange({ ...v, badge: e.target.value })} className={`${field} mt-1`} /></label>
        <label className={label}>Heading<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
      </div>
      <label className={label}>Description<textarea rows={4} value={v.body} onChange={(e) => onChange({ ...v, body: e.target.value })} className={`${field} mt-1`} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Button text (optional)<input value={v.ctaText} onChange={(e) => onChange({ ...v, ctaText: e.target.value })} className={`${field} mt-1`} /></label>
        <label className={label}>Button link (optional)<input value={v.ctaLink} onChange={(e) => onChange({ ...v, ctaLink: e.target.value })} placeholder="/shop" className={`${field} mt-1`} /></label>
      </div>
    </div>
  );
}

export function FaqForm({ value: v, onChange }: { value: FaqContent; onChange: (c: FaqContent) => void }) {
  const setItem = (i: number, patch: Partial<FaqContent["items"][number]>) =>
    onChange({ ...v, items: v.items.map((item, j) => (j === i ? { ...item, ...patch } : item)) });
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Heading<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
        <label className={label}>Subtitle (optional)<input value={v.subtitle} onChange={(e) => onChange({ ...v, subtitle: e.target.value })} className={`${field} mt-1`} /></label>
      </div>
      {v.items.map((item, i) => (
        <div key={i} className="space-y-2 rounded-lg border p-3">
          <div className="flex gap-2">
            <input value={item.question} onChange={(e) => setItem(i, { question: e.target.value })} placeholder="Question" className={field} />
            <button type="button" onClick={() => onChange({ ...v, items: v.items.filter((_, j) => j !== i) })} aria-label="Remove question" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border text-destructive"><Trash2 className="size-4" /></button>
          </div>
          <textarea rows={2} value={item.answer} onChange={(e) => setItem(i, { answer: e.target.value })} placeholder="Answer" className={field} />
        </div>
      ))}
      {v.items.length < 15 && (
        <button type="button" onClick={() => onChange({ ...v, items: [...v.items, { question: "", answer: "" }] })} className="inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs hover:bg-muted"><Plus className="size-3.5" />Add question</button>
      )}
    </div>
  );
}

export function DeliveryReturnsForm({ value: v, onChange }: { value: DeliveryReturnsContent; onChange: (c: DeliveryReturnsContent) => void }) {
  return (
    <div className="space-y-3">
      <label className={label}>Section heading<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded-xl border p-3">
          <label className={label}>Delivery card title<input value={v.deliveryTitle} onChange={(e) => onChange({ ...v, deliveryTitle: e.target.value })} className={`${field} mt-1`} /></label>
          <label className={label}>Delivery details<textarea rows={4} value={v.deliveryBody} onChange={(e) => onChange({ ...v, deliveryBody: e.target.value })} className={`${field} mt-1`} /></label>
        </div>
        <div className="space-y-2 rounded-xl border p-3">
          <label className={label}>Returns card title<input value={v.returnsTitle} onChange={(e) => onChange({ ...v, returnsTitle: e.target.value })} className={`${field} mt-1`} /></label>
          <label className={label}>Return & refund policy<textarea rows={4} value={v.returnsBody} onChange={(e) => onChange({ ...v, returnsBody: e.target.value })} className={`${field} mt-1`} /></label>
        </div>
      </div>
    </div>
  );
}

export function TrustPaymentForm({ value: v, onChange }: { value: TrustPaymentContent; onChange: (c: TrustPaymentContent) => void }) {
  const setItem = (i: number, patch: Partial<TrustPaymentContent["items"][number]>) =>
    onChange({ ...v, items: v.items.map((item, j) => (j === i ? { ...item, ...patch } : item)) });
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Heading<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
        <label className={label}>Subtitle<input value={v.subtitle} onChange={(e) => onChange({ ...v, subtitle: e.target.value })} className={`${field} mt-1`} /></label>
      </div>
      {v.items.map((b, i) => {
        const Icon = BENEFIT_ICONS[b.icon]!;
        return (
          <div key={i} className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tint text-primary"><Icon className="size-5" /></span>
              <select value={b.icon} onChange={(e) => setItem(i, { icon: e.target.value })} aria-label="Icon" className={field}>
                {Object.keys(BENEFIT_ICONS).map((k) => <option key={k} value={k}>{ICON_LABELS[k]}</option>)}
              </select>
              <button type="button" onClick={() => onChange({ ...v, items: v.items.filter((_, j) => j !== i) })} aria-label="Remove item" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border text-destructive"><Trash2 className="size-4" /></button>
            </div>
            <input value={b.title} onChange={(e) => setItem(i, { title: e.target.value })} placeholder="Title" className={field} />
            <input value={b.description} onChange={(e) => setItem(i, { description: e.target.value })} placeholder="Short description" className={field} />
          </div>
        );
      })}
      {v.items.length < 4 && (
        <button type="button" onClick={() => onChange({ ...v, items: [...v.items, { icon: "shield", title: "", description: "" }] })} className="inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs hover:bg-muted"><Plus className="size-3.5" />Add badge</button>
      )}
    </div>
  );
}