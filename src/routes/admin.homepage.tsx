import { pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { homepageQuery, storefrontQuery } from "@/lib/catalog.queries";
import { inputCls } from "@/components/AuthCard";
import { DEFAULT_STOREFRONT, HERO_FALLBACK, MAX_SLIDES, safeLink, type StorefrontSettings } from "@/lib/site-settings";
import { saveStorefrontFields } from "@/lib/storefront-admin";
import { removeStoredImages, uploadProductImage } from "@/lib/product-admin.api";
import { validateImageFile } from "@/lib/product-admin";
import { DEFAULT_HOMEPAGE, HOMEPAGE_KEY, SECTION_LABELS, normalizeHomepage, promoLink, type HomepageSettings, type PromoBanner } from "@/lib/homepage";

export const Route = createFileRoute("/admin/homepage")({ staticData: { sitemap: false },
  head: () => pageHead({ path: "/admin/homepage", title: "Homepage layout — Comfort Z Admin", description: "Manage homepage layout for your Comfort Z store.", noindex: true }),
  component: HomepageAdmin,
});

function HomepageAdmin() {
  const qc = useQueryClient();
  const { data } = useQuery(homepageQuery);
  const [form, setForm] = useState<HomepageSettings>(DEFAULT_HOMEPAGE);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm(data); }, [data]);

  const move = (i: number, d: -1 | 1) => setForm((f) => {
    const s = [...f.sections]; const j = i + d;
    if (j < 0 || j >= s.length) return f;
    [s[i], s[j]] = [s[j]!, s[i]!];
    return { ...f, sections: s };
  });
  const toggle = (i: number, v: boolean) => setForm((f) => ({ ...f, sections: f.sections.map((s, k) => (k === i ? { ...s, visible: v } : s)) }));

  const [promoFiles, setPromoFiles] = useState<(File | null)[]>([null, null]);
  const setPromo = (i: number, patch: Partial<PromoBanner>) => setForm((f) => ({ ...f, promos: f.promos.map((p, k) => (k === i ? { ...p, ...patch } : p)) }));

  async function save() {
    for (const p of form.promos) if (p.ctaLink.trim() && promoLink(p.ctaLink) !== p.ctaLink.trim()) return void toast.error("Promo links must start with / or https://");
    setBusy(true);
    let value: HomepageSettings;
    try {
      for (const f of promoFiles) if (f) { const problem = validateImageFile(f); if (problem) throw new Error(problem); }
      const promos = await Promise.all(form.promos.map(async (p, i) => { const f = promoFiles[i]; return f ? { ...p, imageUrl: await uploadProductImage(f) } : p; }));
      value = normalizeHomepage({ ...form, promos });
    } catch (err) { setBusy(false); return void toast.error(err instanceof Error ? err.message : "Image upload failed."); }
    const { error } = await supabase.from("site_settings").upsert({ key: HOMEPAGE_KEY, value });
    setBusy(false);
    if (error) return void toast.error("Couldn't save the homepage layout.");
    const kept = new Set(value.promos.map((p) => p.imageUrl));
    const old = (data?.promos ?? []).map((p) => p.imageUrl).filter((u): u is string => !!u && !kept.has(u));
    if (old.length) void removeStoredImages(old).catch(() => undefined);
    setPromoFiles([null, null]);
    setForm(value);
    qc.setQueryData(homepageQuery.queryKey, value);
    toast.success("Homepage updated.");
  }

  return (
    <div className="max-w-2xl space-y-8">
      <HeroEditor />
      <div>
        <h2 className="text-2xl font-bold text-brand-deep">Homepage layout</h2>
        <p className="mt-1 text-sm text-muted-foreground">Turn sections on or off and use the arrows to change their order. Product sections with no matching products stay hidden automatically.</p>
      </div>
      <ul className="divide-y rounded-xl border bg-card shadow-sm">
        {form.sections.map((s, i) => (
          <li key={s.id} className="flex items-center gap-3 p-3 sm:p-4">
            <div className="flex flex-col">
              <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === form.sections.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
            </div>
            <span className="min-w-0 flex-1 font-medium">{SECTION_LABELS[s.id]}</span>
            <Switch checked={s.visible} onCheckedChange={(v) => toggle(i, v)} aria-label={`Show ${SECTION_LABELS[s.id]}`} />
          </li>
        ))}
      </ul>
      <div>
        <h2 className="text-xl font-bold text-brand-deep">Two promo banners</h2>
        <p className="mt-1 text-sm text-muted-foreground">Side by side under Featured products (stacked on phones). A banner with no headline and no image is hidden.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {form.promos.map((p, i) => (
          <div key={i} className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <p className="font-semibold">Banner {i + 1}</p>
            {(promoFiles[i] || p.imageUrl) && <img src={promoFiles[i] ? URL.createObjectURL(promoFiles[i]!) : p.imageUrl!} alt="" className="aspect-[2/1] w-full rounded-lg object-cover" />}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm" onChange={(e) => { const f = e.target.files?.[0] ?? null; setPromoFiles((l) => l.map((x, k) => (k === i ? f : x))); }} />
            {(p.imageUrl || promoFiles[i]) && <Button type="button" variant="outline" size="sm" onClick={() => { setPromo(i, { imageUrl: null }); setPromoFiles((l) => l.map((x, k) => (k === i ? null : x))); }}>Remove image</Button>}
            <p className="text-xs text-muted-foreground">Best size 1200×600. Text sits on the left, so keep the subject on the right.</p>
            {([["title", "Headline", 60], ["text", "Short text", 120], ["ctaLabel", "Button label", 30], ["ctaLink", "Button link (/category/… or https://…)", 300]] as const).map(([k, label, max]) => (
              <label key={k} className="block text-sm font-medium">{label}
                <input className={`${inputCls} mt-1`} value={p[k]} maxLength={max} onChange={(e) => setPromo(i, { [k]: e.target.value })} />
              </label>
            ))}
          </div>
        ))}
      </div>
      <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save homepage"}</Button>
    </div>
  );
}

type HeroText = "heroEyebrow" | "heroTitle" | "heroSubtitle" | "heroCtaLabel" | "heroCtaLink";
const heroFields: { key: HeroText; label: string; max: number; placeholder: string }[] = [
  { key: "heroEyebrow", label: "Small label above the headline (optional)", max: 80, placeholder: "নতুন কালেকশন" },
  { key: "heroTitle", label: "Headline", max: 80, placeholder: HERO_FALLBACK.title },
  { key: "heroSubtitle", label: "Short text", max: 240, placeholder: HERO_FALLBACK.subtitle },
  { key: "heroCtaLabel", label: "Button label", max: 40, placeholder: HERO_FALLBACK.ctaLabel },
  { key: "heroCtaLink", label: "Button link (a page like /shop or /shop?sort=deals, or an https link)", max: 300, placeholder: "/shop" },
];
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

function HeroEditor() {
  const qc = useQueryClient();
  const { data } = useQuery(storefrontQuery);
  const [form, setForm] = useState<StorefrontSettings>(DEFAULT_STOREFRONT);
  const [newSlides, setNewSlides] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm(data); }, [data]);
  const set = <K extends keyof StorefrontSettings>(k: K, v: StorefrontSettings[K]) => setForm((f) => ({ ...f, [k]: v }));
  const total = form.heroImages.length + newSlides.length;

  function addSlides(files: FileList | null) {
    const picked = Array.from(files ?? []);
    const room = MAX_SLIDES - total;
    if (picked.length > room) toast.error(`You can have up to ${MAX_SLIDES} banner images.`);
    setNewSlides((s) => [...s, ...picked.slice(0, Math.max(0, room))]);
  }

  async function save() {
    if (form.heroCtaLink.trim() && safeLink(form.heroCtaLink) !== form.heroCtaLink.trim()) return void toast.error("Button link must start with / (a page on your site) or https://");
    setBusy(true);
    try {
      for (const f of newSlides) { const problem = validateImageFile(f); if (problem) throw new Error(problem); }
      const uploaded: string[] = [];
      for (const f of newSlides) uploaded.push(await uploadProductImage(f));
      const value = await saveStorefrontFields({
        heroEyebrow: form.heroEyebrow, heroTitle: form.heroTitle, heroSubtitle: form.heroSubtitle, heroCtaLabel: form.heroCtaLabel,
        heroCtaLink: form.heroCtaLink.trim() || "/shop", heroImages: [...form.heroImages, ...uploaded],
      });
      const kept = new Set(value.heroImages);
      const old = (data?.heroImages ?? []).filter((u) => !kept.has(u));
      if (old.length) await removeStoredImages(old).catch(() => undefined);
      setNewSlides([]);
      await qc.invalidateQueries({ queryKey: storefrontQuery.queryKey });
      toast.success("Banner saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Banner couldn't be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-brand-deep">Home page banner</h1>
        <p className="mt-1 text-sm text-muted-foreground">Headline and button on the left, image on the right. Empty text boxes show the grey example text.</p>
      </div>
      <div className="space-y-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5">
        {heroFields.map((f) => (
          <label key={f.key} className="block text-sm font-medium">{f.label}
            {f.key === "heroSubtitle"
              ? <textarea className={`${inputCls} mt-1 min-h-20`} value={form[f.key]} maxLength={f.max} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />
              : <input className={`${inputCls} mt-1`} value={form[f.key]} maxLength={f.max} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />}
          </label>
        ))}
        <div className="text-sm font-medium">Banner images ({total}/{MAX_SLIDES}) — they rotate every 5 seconds
          {total > 0 && <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {form.heroImages.map((url, i) => (
              <div key={url}>
                <img src={url} alt={`Banner ${i + 1}`} className="aspect-[1920/850] w-full rounded-lg border bg-muted object-cover" />
                <Button type="button" variant="outline" size="sm" className="mt-1 w-full" onClick={() => set("heroImages", form.heroImages.filter((u) => u !== url))}>Remove</Button>
              </div>
            ))}
            {newSlides.map((f, i) => (
              <div key={`${f.name}-${i}`}>
                <img src={URL.createObjectURL(f)} alt="New banner" className="aspect-[1920/850] w-full rounded-lg border bg-muted object-cover opacity-80" />
                <Button type="button" variant="outline" size="sm" className="mt-1 w-full" onClick={() => setNewSlides((s) => s.filter((_, j) => j !== i))}>Remove (not saved yet)</Button>
              </div>
            ))}
          </div>}
          <input type="file" multiple accept={IMAGE_ACCEPT} disabled={total >= MAX_SLIDES} onChange={(e) => { addSlides(e.target.files); e.target.value = ""; }} className="mt-2 block text-sm" />
          <p className="mt-2 text-xs font-normal text-muted-foreground">Best size: 1920×850 pixels. Pictures of this shape show in full on phones, tablets and computers; other shapes get their edges trimmed, as in the previews above. With no images, your featured products are shown instead.</p>
        </div>
        <Button type="button" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save banner"}</Button>
      </div>
    </section>
  );
}
