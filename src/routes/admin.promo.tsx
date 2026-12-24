import { pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { inputCls } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { promoQuery } from "@/lib/catalog.queries";
import { DEFAULT_PROMO, PROMO_KEY, PROMO_SEEN_KEY, normalizePromo, safeLink, type PromoSettings } from "@/lib/promo";
import { removeStoredImages, uploadProductImage } from "@/lib/product-admin.api";
import { validateImageFile } from "@/lib/product-admin";

export const Route = createFileRoute("/admin/promo")({ staticData: { sitemap: false },
  head: () => pageHead({ path: "/admin/promo", title: "Promotional popup — Comfort Z Admin", description: "Manage promotional popup for your Comfort Z store.", noindex: true }),
  component: PromoPage,
});

function PromoPage() {
  const qc = useQueryClient();
  const { data } = useQuery(promoQuery);
  const [form, setForm] = useState<PromoSettings>(DEFAULT_PROMO);
  const [saved, setSaved] = useState<PromoSettings>(DEFAULT_PROMO);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) { setForm(data); setSaved(data); } }, [data]);
  const set = <K extends keyof PromoSettings>(k: K, v: PromoSettings[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function pickImage(file: File | undefined) {
    if (!file) return;
    const problem = validateImageFile(file);
    if (problem) return void toast.error(problem);
    setBusy(true);
    try { set("imageUrl", await uploadProductImage(file)); } catch { toast.error("Image upload failed."); }
    setBusy(false);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (form.buttonLink.trim() && !safeLink(form.buttonLink)) return void toast.error('Button link must start with "/" (like /shop) or https://');
    const value = normalizePromo(form);
    setBusy(true);
    const { error } = await supabase.from("site_settings").upsert({ key: PROMO_KEY, value });
    setBusy(false);
    if (error) return void toast.error("Couldn't save the popup.");
    if (saved.imageUrl && saved.imageUrl !== value.imageUrl) void removeStoredImages([saved.imageUrl]).catch(() => undefined);
    qc.setQueryData(promoQuery.queryKey, value);
    setSaved(value); setForm(value);
    toast.success("Popup saved.");
  }

  return (
    <form onSubmit={save} className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-deep">Promo Popup</h1>
        <p className="text-sm text-muted-foreground">Shown once per visit, 3 seconds after the page opens. Never shown on checkout or in the admin area.</p>
      </div>
      <div className="space-y-5 rounded-xl border bg-card p-5 shadow-sm">
        <label className="flex items-center justify-between gap-4"><span><span className="block font-semibold">Show popup</span><span className="text-xs text-muted-foreground">Turn off to hide it for everyone.</span></span><Switch checked={form.enabled} onCheckedChange={(v) => set("enabled", v)} /></label>
        <div><label htmlFor="pt" className="mb-1 block text-sm font-semibold">Title</label><input id="pt" className={inputCls} maxLength={80} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Get 10% off your first order" /></div>
        <div><label htmlFor="px" className="mb-1 block text-sm font-semibold">Text</label><textarea id="px" rows={3} className={inputCls} maxLength={300} value={form.text} onChange={(e) => set("text", e.target.value)} placeholder="Use code WELCOME10 at checkout." /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="pb" className="mb-1 block text-sm font-semibold">Button label</label><input id="pb" className={inputCls} maxLength={40} value={form.buttonLabel} onChange={(e) => set("buttonLabel", e.target.value)} placeholder="Shop now" /></div>
          <div><label htmlFor="pl" className="mb-1 block text-sm font-semibold">Button link</label><input id="pl" className={inputCls} maxLength={300} value={form.buttonLink} onChange={(e) => set("buttonLink", e.target.value)} placeholder="/shop" /></div>
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold">Image (optional)</p>
          <p className="mb-2 text-xs text-muted-foreground">Recommended 800x600 pixels (4:3).</p>
          {form.imageUrl && <img src={form.imageUrl} alt="" className="mb-2 aspect-[4/3] w-full max-w-xs rounded-lg object-cover" />}
          <div className="flex flex-wrap gap-2">
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = ""; }} className="text-sm" />
            {form.imageUrl && <Button type="button" variant="outline" onClick={() => set("imageUrl", null)}>Remove image</Button>}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save popup"}</Button>
        <Button type="button" variant="outline" onClick={() => { try { sessionStorage.removeItem(PROMO_SEEN_KEY); } catch { /* ignore */ } toast("Open the shop in this tab to see the popup again."); }}>Preview again</Button>
      </div>
    </form>
  );
}
