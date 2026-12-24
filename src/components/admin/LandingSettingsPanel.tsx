import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { catalogQuery } from "@/lib/catalog.queries";
import { moveItem, type LandingPageSettings, type RelatedLayout, type RelatedMode } from "@/lib/landing";
import { ImagePicker } from "./LandingSectionForms";

const field = "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-ring sm:text-sm";
const label = "block text-sm font-medium";

export function LandingSettingsPanel({
  value: s,
  onChange,
}: {
  value: LandingPageSettings;
  onChange: (next: LandingPageSettings) => void;
}) {
  const catalog = useQuery(catalogQuery).data;
  const [search, setSearch] = useState("");
  const products = catalog?.products ?? [];
  const categories = catalog?.categories ?? [];
  const rel = s.relatedProducts;
  const patchRel = (patch: Partial<LandingPageSettings["relatedProducts"]>) =>
    onChange({ ...s, relatedProducts: { ...rel, ...patch } });

  const toggleCat = (id: string) =>
    patchRel({ categoryIds: rel.categoryIds.includes(id) ? rel.categoryIds.filter((x) => x !== id) : [...rel.categoryIds, id] });
  const toggleProd = (id: string) =>
    patchRel({ productIds: rel.productIds.includes(id) ? rel.productIds.filter((x) => x !== id) : [...rel.productIds, id].slice(0, 24) });

  const byId = new Map(products.map((p) => [p.id, p]));
  const filtered = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())).slice(0, 40);

  return (
    <div className="space-y-6">
      {/* Related Products */}
      <section className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground">Related Products Section</h2>
            <p className="text-xs text-muted-foreground">Optional recommendations shown below the main product sections.</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={rel.enabled} onChange={(e) => patchRel({ enabled: e.target.checked })} className="size-4" />
            <span>{rel.enabled ? "Enabled" : "Disabled"}</span>
          </label>
        </div>

        {rel.enabled && (
          <div className="space-y-4 border-t pt-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className={label}>Section heading<input value={rel.heading} onChange={(e) => patchRel({ heading: e.target.value })} placeholder="You May Also Like" className={`${field} mt-1`} /></label>
              <label className={label}>Maximum products<input type="number" min={1} max={24} value={rel.limit} onChange={(e) => patchRel({ limit: Math.min(24, Math.max(1, Number(e.target.value) || 4)) })} className={`${field} mt-1`} /></label>
              <div>
                <span className={label}>Layout</span>
                <div className="mt-1 flex gap-2">
                  {([["grid", "Grid"], ["carousel", "Carousel"]] as [RelatedLayout, string][]).map(([val, text]) => (
                    <button key={val} type="button" onClick={() => patchRel({ layout: val })}
                      className={`min-h-10 flex-1 rounded-lg border text-sm font-medium ${rel.layout === val ? "border-primary bg-tint text-primary" : "hover:bg-muted"}`}>
                      {text}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <span className={label}>How to choose related products</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {([
                  ["same_category", "Primary product's category"],
                  ["categories", "Selected categories"],
                  ["manual", "Hand-picked products"],
                ] as [RelatedMode, string][]).map(([mode, text]) => (
                  <button key={mode} type="button" onClick={() => patchRel({ mode })}
                    className={`min-h-9 rounded-full border px-3.5 text-xs font-medium ${rel.mode === mode ? "border-primary bg-tint text-primary" : "hover:bg-muted"}`}>
                    {text}
                  </button>
                ))}
              </div>
            </div>

            {rel.mode === "categories" && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">Select one or more categories to display:</p>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <label key={c.id} className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${rel.categoryIds.includes(c.id) ? "border-primary bg-tint text-primary" : "bg-background hover:bg-muted"}`}>
                      <input type="checkbox" checked={rel.categoryIds.includes(c.id)} onChange={() => toggleCat(c.id)} className="size-3.5" />
                      <span>{c.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {rel.mode === "manual" && (
              <div className="space-y-3">
                {rel.productIds.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">Selected order ({rel.productIds.length})</p>
                    <ul className="divide-y rounded-lg border">
                      {rel.productIds.map((pid, idx) => (
                        <li key={pid} className="flex items-center gap-2 px-3 py-2 text-sm">
                          <span className="min-w-0 flex-1 truncate">{byId.get(pid)?.name ?? "Unknown product"}</span>
                          <button type="button" disabled={idx === 0} onClick={() => patchRel({ productIds: moveItem(rel.productIds, idx, -1) })} aria-label="Move up" className="grid h-8 w-8 place-items-center rounded border disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
                          <button type="button" disabled={idx === rel.productIds.length - 1} onClick={() => patchRel({ productIds: moveItem(rel.productIds, idx, 1) })} aria-label="Move down" className="grid h-8 w-8 place-items-center rounded border disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
                          <button type="button" onClick={() => toggleProd(pid)} aria-label="Remove" className="grid h-8 w-8 place-items-center rounded border text-destructive"><X className="size-3.5" /></button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search catalog products to add…" className={field} />
                <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border">
                  {filtered.map((p) => (
                    <li key={p.id}>
                      <label className="flex min-h-10 cursor-pointer items-center gap-3 px-3 text-sm hover:bg-muted">
                        <input type="checkbox" checked={rel.productIds.includes(p.id)} onChange={() => toggleProd(p.id)} className="size-4" />
                        <span className="truncate">{p.name}</span>
                      </label>
                    </li>
                  ))}
                  {!filtered.length && <li className="p-3 text-xs text-muted-foreground">No matching products.</li>}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Page Display & Section Toggles */}
      <section className="space-y-3 rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="text-base font-bold text-foreground">Page Display & Quick Visibility</h2>
        <p className="text-xs text-muted-foreground">Turn off any element here to create a focused single-product landing page without deleting your content.</p>
        <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
          {([
            ["showHeader", "Show store header"],
            ["showFooter", "Show footer"],
            ["showStickyBar", "Enable mobile sticky purchase bar"],
            ["showVideo", "Show Product Video sections"],
            ["showReviews", "Show Customer Reviews sections"],
            ["showFaq", "Show FAQ sections"],
            ["showDelivery", "Show Delivery & Returns sections"],
            ["showTrust", "Show Trust & Payment sections"],
          ] as const).map(([key, text]) => (
            <label key={key} className="flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm hover:bg-muted/40">
              <input type="checkbox" checked={s[key]} onChange={(e) => onChange({ ...s, [key]: e.target.checked })} className="size-4" />
              <span>{text}</span>
            </label>
          ))}
        </div>
      </section>

      {/* SEO & Social Sharing */}
      <section className="space-y-3 rounded-xl border bg-card p-5 shadow-sm">
        <h2 className="text-base font-bold text-foreground">SEO & Social Sharing</h2>
        <label className={label}>Custom SEO title <span className="font-normal text-muted-foreground">(optional — defaults to page title)</span>
          <input value={s.seoTitle} onChange={(e) => onChange({ ...s, seoTitle: e.target.value })} maxLength={100} className={`${field} mt-1`} />
        </label>
        <label className={label}>Meta description <span className="font-normal text-muted-foreground">(shown in Google & Facebook previews)</span>
          <textarea rows={3} value={s.seoDescription} onChange={(e) => onChange({ ...s, seoDescription: e.target.value })} maxLength={200} className={`${field} mt-1`} />
        </label>
        <ImagePicker title="Social sharing image (optional — defaults to primary product photo)" value={s.ogImage} onChange={(ogImage) => onChange({ ...s, ogImage })} />
      </section>
    </div>
  );
}