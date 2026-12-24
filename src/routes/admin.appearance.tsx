import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { inputCls } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { storefrontQuery } from "@/lib/catalog.queries";
import { ANNOUNCEMENT_COUNT, DEFAULT_ANNOUNCEMENTS, DEFAULT_STOREFRONT, type StorefrontSettings } from "@/lib/site-settings";
import { saveStorefrontFields } from "@/lib/storefront-admin";
import { removeStoredImages, uploadProductImage } from "@/lib/product-admin.api";
import { validateImageFile } from "@/lib/product-admin";
import { prepareFavicon } from "@/lib/favicon";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/appearance")({ staticData: { sitemap: false },
  head: () => pageHead({ path: '/admin/appearance', title: 'Appearance — Comfort Z Admin', description: 'Manage Comfort Z logos, favicon, footer description and announcements.', noindex: true }),
  component: AppearancePage,
});

const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

function AppearancePage() {
  const queryClient = useQueryClient();
  const { data } = useQuery(storefrontQuery);
  const [form, setForm] = useState<StorefrontSettings>(DEFAULT_STOREFRONT);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [footerFile, setFooterFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm(data); }, [data]);

  const set = <K extends keyof StorefrontSettings>(k: K, v: StorefrontSettings[K]) => setForm((f) => ({ ...f, [k]: v }));
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const uploaded: string[] = [];
    let saved = false;
    try {
      for (const f of [...(logoFile ? [logoFile] : []), ...(footerFile ? [footerFile] : [])]) {
        const problem = validateImageFile(f);
        if (problem) throw new Error(problem);
      }
      const prepared = faviconFile ? await prepareFavicon(faviconFile) : null;
      const upload = async (f: File) => { const url = await uploadProductImage(f); uploaded.push(url); return url; };
      const logoUrl = logoFile ? await upload(logoFile) : form.logoUrl;
      const footerLogoUrl = footerFile ? await upload(footerFile) : form.footerLogoUrl;
      const faviconUrl = prepared ? await upload(prepared) : form.faviconUrl;
      const value = await saveStorefrontFields({ logoUrl, footerLogoUrl, faviconUrl, footerDescription: form.footerDescription, tagline: form.tagline, announcementItems: form.announcementItems });
      saved = true;
      const kept = new Set([value.logoUrl, value.footerLogoUrl, value.faviconUrl, ...value.heroImages]);
      const old = [data?.logoUrl, data?.footerLogoUrl, data?.faviconUrl].filter((u): u is string => !!u && !kept.has(u));
      if (old.length) await removeStoredImages(old).catch(() => undefined);
      setLogoFile(null);
      setFooterFile(null);
      setFaviconFile(null);
      await queryClient.invalidateQueries({ queryKey: storefrontQuery.queryKey });
      toast.success("Appearance saved.");
    } catch (err) {
      if (!saved && uploaded.length) await removeStoredImages(uploaded).catch(() => undefined);
      toast.error(err instanceof Error ? err.message : "Settings couldn't be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-bold text-brand-deep">Appearance</h1>
      <p className="mt-1 text-sm text-muted-foreground">Change your logos, the line under the logo and the thin top bar. The home page banner is in Homepage. Store colours are fixed to the Comfort Z palette.</p>
      <form onSubmit={save} className="mt-6 space-y-6">
        <section className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Top announcement bar</h2>
          <p className="text-xs text-muted-foreground">Three short lines in the thin dark bar at the very top. Leave a line empty to skip it; leave all empty to hide the bar.</p>
          {Array.from({ length: ANNOUNCEMENT_COUNT }, (_, i) => (
            <label key={i} className="block text-sm font-medium">Line {i + 1}
              <input className={`${inputCls} mt-1`} value={form.announcementItems[i] ?? ""} maxLength={60} placeholder={DEFAULT_ANNOUNCEMENTS[i]}
                onChange={(e) => set("announcementItems", Array.from({ length: ANNOUNCEMENT_COUNT }, (_, k) => (k === i ? e.target.value : form.announcementItems[k] ?? "")))} />
            </label>
          ))}
        </section>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Header Logo</h2>
          {form.logoUrl && <img src={form.logoUrl} alt="Logo preview" className="mt-3 h-12 max-w-[200px] rounded border bg-background object-contain p-1" />}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input type="file" accept={IMAGE_ACCEPT} onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)} className="text-sm" />
            {(form.logoUrl || logoFile) && <Button type="button" variant="outline" size="sm" onClick={() => { set("logoUrl", null); setLogoFile(null); }}>Remove logo</Button>}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Use a 3:1 image (e.g. 300×100 pixels), transparent PNG is best. The header shows the logo in a 3:1 box, so extra empty space around it is trimmed.</p>
          <label className="mt-4 block text-sm font-medium">Small line under the logo (leave empty to hide)
            <input className={`${inputCls} mt-1`} value={form.tagline} maxLength={50} placeholder={DEFAULT_STOREFRONT.tagline} onChange={(e) => set("tagline", e.target.value)} />
          </label>
        </section>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Footer Logo</h2>
          {form.footerLogoUrl && <img src={form.footerLogoUrl} alt="Footer logo preview" className="mt-3 h-12 max-w-[200px] rounded border bg-background object-contain p-1" />}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input type="file" accept={IMAGE_ACCEPT} onChange={(e) => setFooterFile(e.target.files?.[0] ?? null)} className="text-sm" />
            {(form.footerLogoUrl || footerFile) && <Button type="button" variant="outline" size="sm" onClick={() => { set("footerLogoUrl", null); setFooterFile(null); }}>Remove footer logo</Button>}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Recommended Size: Max width 200px, Transparent PNG is best.</p>
          <label className="mt-4 block text-sm font-medium">Footer description (leave empty to hide)
            <textarea className={`${inputCls} mt-1`} rows={3} maxLength={400} value={form.footerDescription} onChange={(e) => set('footerDescription', e.target.value)} />
          </label>
        </section>
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Favicon</h2>
          {form.faviconUrl && <img src={form.faviconUrl} alt="Current favicon" className="mt-3 size-12 rounded border bg-background object-contain" />}
          <label className="mt-3 block text-sm font-medium">Upload favicon
            <input aria-label="Upload favicon" type="file" accept="image/png" className="mt-2 block max-w-full text-sm" onChange={(e) => setFaviconFile(e.target.files?.[0] ?? null)} />
          </label>
          <p className="mt-2 text-xs text-muted-foreground">Square PNG, 512 × 512 pixels recommended (minimum 32 × 32, max 5 MB). Used for your browser tab, app icon and install banner.</p>
          {(form.faviconUrl || faviconFile) && <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => { set('faviconUrl', null); setFaviconFile(null); }}>Remove favicon</Button>}
        </section>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save appearance"}</Button>
      </form>
    </div>
  );
}
