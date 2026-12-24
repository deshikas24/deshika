import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown, ArrowLeft, ArrowUp, ChevronDown, ChevronRight, Copy, ExternalLink, Eye, EyeOff,
  ImagePlus, LayoutTemplate, Monitor, Plus, Settings2, Smartphone, Star, Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { pageHead } from "@/lib/seo";
import { supabase } from "@/lib/supabase/client";
import { catalogQuery } from "@/lib/catalog.queries";
import { uploadProductImage } from "@/lib/product-admin.api";
import {
  BENEFIT_ICONS, ICON_LABELS, PRODUCT_LANDING_TEMPLATE, SECTION_TYPES, defaultContent, landingSlug, moveItem,
  normalizeBenefits, normalizeCta, normalizeDeliveryReturns, normalizeFaq, normalizeHero, normalizeImageText,
  normalizeLandingSettings, normalizeProblemSolution, normalizeProductDetails, normalizeProductGrid,
  normalizeProductShowcase, normalizeReviews, normalizeRichText, normalizeTrustPayment, normalizeVideoShowcase,
  sectionMeta,
  type BenefitsContent, type CtaContent, type HeroContent, type LandingPageSettings, type ProductGridContent,
  type ReviewsContent, type RichTextContent, type SectionBackground, type SectionType,
} from "@/lib/landing";
import { ProblemSolutionForm, ProductShowcaseForm, VideoShowcaseForm } from "@/components/admin/LandingSectionForms";
import { DeliveryReturnsForm, FaqForm, ImageTextForm, ProductDetailsForm, TrustPaymentForm } from "@/components/admin/LandingExtraForms";
import { LandingSettingsPanel } from "@/components/admin/LandingSettingsPanel";
import { LandingSections } from "@/components/LandingSections";
import { RelatedProductsSection } from "@/components/LandingExtraBlocks";

export const Route = createFileRoute("/admin/landing-pages/$id")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/landing-pages/$id", title: "Landing page editor — Comfort Z Admin", description: "Manage landing page editor for your Comfort Z store.", noindex: true }), component: Editor });

type Draft = { key: string; id?: string; type: SectionType; content: unknown };
type EditorTab = "sections" | "settings" | "preview";
const field = "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-ring sm:text-sm";
const label = "block text-sm font-medium";

function Editor() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const catalog = useQuery(catalogQuery).data;
  const products = catalog?.products ?? [];
  const q = useQuery({ queryKey: ["admin", "landing", id], queryFn: async () => {
    const { data: page, error } = await supabase.from("landing_pages").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!page) return null;
    const { data: sections, error: e2 } = await supabase.from("landing_page_sections").select("*").eq("landing_page_id", id).order("display_order").order("id");
    if (e2) throw e2;
    return { page, sections };
  } });
  const [tab, setTab] = useState<EditorTab>("sections");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [pageTitle, setPageTitle] = useState("");
  const [pageSlug, setPageSlug] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [primaryProductId, setPrimaryProductId] = useState("");
  const [settings, setSettings] = useState<LandingPageSettings | null>(null);
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (q.data && drafts === null) {
      setPageTitle(q.data.page.title);
      setPageSlug(q.data.page.slug);
      setIsPublished(q.data.page.is_published);
      setPrimaryProductId(q.data.page.product_id ?? "");
      setSettings(normalizeLandingSettings(q.data.page.settings_json));
      setDrafts(q.data.sections.map((s) => ({ key: s.id, id: s.id, type: s.section_type as SectionType, content: s.content_json })));
    }
  }, [q.data, drafts]);

  if (q.isLoading || (q.data && (!drafts || !settings))) return <p className="text-muted-foreground">Loading…</p>;
  if (q.isError || !q.data || !drafts || !settings) return <div className="space-y-3"><p className="text-destructive">Page not found.</p><Link to="/admin/landing-pages" className="text-sm underline">Back to landing pages</Link></div>;

  const update = (next: Draft[]) => { setDrafts(next); setDirty(true); };
  const mergeContent = (i: number, nextFields: Record<string, unknown>) => {
    const cur = drafts[i]!;
    const base = cur.content && typeof cur.content === "object" && !Array.isArray(cur.content) ? (cur.content as Record<string, unknown>) : {};
    update(drafts.map((d, j) => (j === i ? { ...d, content: { ...base, ...nextFields } } : d)));
  };
  const setMeta = (i: number, patch: { enabled?: boolean; background?: SectionBackground }) => mergeContent(i, patch);
  const add = (type: SectionType) => { update([...drafts, { key: crypto.randomUUID(), type, content: defaultContent(type) }]); toast.success("Section added"); };
  const duplicateSection = (i: number) => {
    const d = drafts[i]!;
    const copy: Draft = { key: crypto.randomUUID(), type: d.type, content: structuredClone(d.content) };
    const next = drafts.slice();
    next.splice(i + 1, 0, copy);
    update(next);
    toast.success("Section duplicated");
  };
  const applyTemplate = () => {
    update(PRODUCT_LANDING_TEMPLATE.map((type) => ({ key: crypto.randomUUID(), type, content: defaultContent(type) })));
    toast.success("Product landing layout added. Edit each section, then save.");
  };
  const del = (i: number) => { if (!window.confirm("Remove this section?")) return; const d = drafts[i]!; if (d.id) setRemoved([...removed, d.id]); update(drafts.filter((_, j) => j !== i)); };

  async function save() {
    if (!drafts || !settings) return;
    const cleanTitle = pageTitle.trim().slice(0, 150);
    const cleanSlug = landingSlug(pageSlug);
    if (!cleanTitle) { toast.error("Please enter a page title."); return; }
    if (!cleanSlug) { toast.error("Please enter a valid web address."); return; }
    setSaving(true);
    try {
      const { error: pe } = await supabase.from("landing_pages").update({
        title: cleanTitle,
        slug: cleanSlug,
        is_published: isPublished,
        product_id: primaryProductId || null,
        settings_json: settings as never,
      }).eq("id", id);
      if (pe) throw new Error(pe.code === "23505" ? "Another page already uses this web address." : "Couldn't save page settings.");

      if (removed.length) { const { error } = await supabase.from("landing_page_sections").delete().in("id", removed); if (error) throw error; }
      const next: Draft[] = [];
      for (const [i, d] of drafts.entries()) {
        const row = { landing_page_id: id, section_type: d.type, content_json: d.content as never, display_order: i };
        if (d.id) { const { error } = await supabase.from("landing_page_sections").update(row).eq("id", d.id); if (error) throw error; next.push(d); }
        else { const { data, error } = await supabase.from("landing_page_sections").insert(row).select("id").single(); if (error) throw error; next.push({ ...d, id: data.id }); }
      }
      setPageSlug(cleanSlug);
      setDrafts(next); setRemoved([]); setDirty(false);
      await Promise.all([qc.invalidateQueries({ queryKey: ["landing"] }), qc.invalidateQueries({ queryKey: ["admin", "landing-pages"] }), qc.invalidateQueries({ queryKey: ["admin", "landing", id] })]);
      toast.success("Page saved");
    } catch (e) { toast.error(e instanceof Error ? e.message : "The page couldn't be saved. Please try again."); }
    finally { setSaving(false); }
  }

  const primaryProduct = primaryProductId ? products.find((p) => p.id === primaryProductId) : undefined;

  return <div className="space-y-6 pb-24">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link to="/admin/landing-pages" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All landing pages</Link>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { setIsPublished((p) => !p); setDirty(true); }}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium ${isPublished ? "border-success/40 bg-success/10 text-success" : "bg-card text-muted-foreground hover:bg-muted"}`}>
          {isPublished ? <><Eye className="size-4" />Published</> : <><EyeOff className="size-4" />Draft</>}
        </button>
        {isPublished && <a href={`/landing/${pageSlug}`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 rounded-full border bg-card px-3.5 text-sm hover:bg-muted"><ExternalLink className="size-4" />View live</a>}
      </div>
    </div>

    {/* Page identity & primary product */}
    <div className="grid gap-3 rounded-xl border bg-card p-4 shadow-sm md:grid-cols-3">
      <label className={label}>Page title<input value={pageTitle} onChange={(e) => { setPageTitle(e.target.value); setDirty(true); }} className={`${field} mt-1`} /></label>
      <label className={label}>URL slug
        <div className="mt-1 flex items-center rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
          <span className="pl-3 text-xs text-muted-foreground">/landing/</span>
          <input value={pageSlug} onChange={(e) => { setPageSlug(e.target.value); setDirty(true); }} onBlur={() => setPageSlug(landingSlug(pageSlug))} className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-sm outline-none" />
        </div>
      </label>
      <label className={label}>Primary product (real catalog record)
        <select value={primaryProductId} onChange={(e) => { setPrimaryProductId(e.target.value); setDirty(true); }} className={`${field} mt-1`}>
          <option value="">— No primary product —</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
    </div>

    {/* Builder tabs */}
    <div className="flex flex-wrap gap-2 border-b pb-3" role="tablist">
      {([
        ["sections", `Sections (${drafts.length})`, LayoutTemplate],
        ["settings", "Page Settings & SEO", Settings2],
        ["preview", "Live Preview", Eye],
      ] as const).map(([key, text, Icon]) => (
        <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition ${tab === key ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-muted"}`}>
          <Icon className="size-4" />{text}
        </button>
      ))}
    </div>

    {tab === "sections" && (
      <div className="space-y-6">
        {!drafts.length && <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          <p>This page is empty. Add your first section below, or start from the full product landing layout.</p>
          <button type="button" onClick={applyTemplate} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-gradient-brand px-5 font-semibold text-primary-foreground shadow"><LayoutTemplate className="h-4 w-4" />Use product landing layout</button>
          <p className="mt-2 text-xs">Adds Product Hero, Overview &amp; Specs, Video, Benefits, Reviews, FAQ, Delivery &amp; Returns, Trust Badges, and CTA.</p>
        </div>}
        <ol className="space-y-4">{drafts.map((d, i) => {
          const metaInfo = SECTION_TYPES.find((t) => t.type === d.type);
          const sm = sectionMeta(d.content);
          const isCollapsed = Boolean(collapsed[d.key]);
          return <li key={d.key} className={`rounded-xl border bg-card shadow-sm transition ${sm.enabled ? "" : "opacity-65"}`}>
            <div className="flex flex-wrap items-center gap-2 border-b p-3">
              <button type="button" onClick={() => setCollapsed((c) => ({ ...c, [d.key]: !c[d.key] }))} aria-label={isCollapsed ? "Expand section" : "Collapse section"} className="grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-muted">
                {isCollapsed ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
              </button>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{metaInfo?.label ?? d.type}</span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium">
                <input type="checkbox" checked={sm.enabled} onChange={(e) => setMeta(i, { enabled: e.target.checked })} className="size-3.5" />
                <span>{sm.enabled ? "Visible" : "Hidden"}</span>
              </label>
              <select value={sm.background} onChange={(e) => setMeta(i, { background: e.target.value as SectionBackground })} aria-label="Section background"
                className="h-9 rounded-md border bg-background px-2 text-xs">
                <option value="white">White bg</option>
                <option value="soft">Soft bg</option>
                <option value="tint">Tint bg</option>
              </select>
              <button type="button" onClick={() => update(moveItem(drafts, i, -1))} disabled={i === 0} aria-label="Move up" className="grid h-9 w-9 place-items-center rounded-md border disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" onClick={() => update(moveItem(drafts, i, 1))} disabled={i === drafts.length - 1} aria-label="Move down" className="grid h-9 w-9 place-items-center rounded-md border disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" onClick={() => duplicateSection(i)} aria-label="Duplicate section" className="grid h-9 w-9 place-items-center rounded-md border hover:bg-muted"><Copy className="h-4 w-4" /></button>
              <button type="button" onClick={() => del(i)} aria-label="Delete section" className="grid h-9 w-9 place-items-center rounded-md border text-destructive hover:bg-destructive/10"><Trash2 className="h-4 w-4" /></button>
            </div>
            {!isCollapsed && (
              <div className="space-y-3 p-4">
                {d.type === "product_showcase" && <ProductShowcaseForm value={normalizeProductShowcase(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "video_showcase" && <VideoShowcaseForm value={normalizeVideoShowcase(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "product_details" && <ProductDetailsForm value={normalizeProductDetails(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "image_text" && <ImageTextForm value={normalizeImageText(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "problem_solution" && <ProblemSolutionForm value={normalizeProblemSolution(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "hero" && <HeroForm value={normalizeHero(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "rich_text" && <TextForm value={normalizeRichText(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "product_grid" && <GridForm value={normalizeProductGrid(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "benefits" && <BenefitsForm value={normalizeBenefits(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "reviews" && <ReviewsForm value={normalizeReviews(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "faq" && <FaqForm value={normalizeFaq(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "delivery_returns" && <DeliveryReturnsForm value={normalizeDeliveryReturns(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "trust_payment" && <TrustPaymentForm value={normalizeTrustPayment(d.content)} onChange={(c) => mergeContent(i, c)} />}
                {d.type === "cta" && <CtaForm value={normalizeCta(d.content)} onChange={(c) => mergeContent(i, c)} />}
              </div>
            )}
          </li>;
        })}</ol>

        <div className="rounded-xl border border-dashed p-4">
          <p className="mb-3 text-sm font-semibold">Add a section</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{SECTION_TYPES.map((t) => <button key={t.type} type="button" onClick={() => add(t.type)} className="flex min-h-14 items-start gap-2 rounded-lg border bg-card p-3 text-left hover:bg-muted">
            <Plus className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span><span className="block text-sm font-semibold">{t.label}</span><span className="block text-xs text-muted-foreground">{t.help}</span></span></button>)}</div>
        </div>
      </div>
    )}

    {tab === "settings" && (
      <LandingSettingsPanel value={settings} onChange={(next) => { setSettings(next); setDirty(true); }} />
    )}

    {tab === "preview" && (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">Live preview of your unsaved changes ({isPublished ? "Published" : "Draft — hidden from shoppers"}).</p>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setPreviewDevice("desktop")} className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium ${previewDevice === "desktop" ? "border-primary bg-tint text-primary" : "hover:bg-muted"}`}><Monitor className="size-3.5" />Desktop</button>
            <button type="button" onClick={() => setPreviewDevice("mobile")} className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium ${previewDevice === "mobile" ? "border-primary bg-tint text-primary" : "hover:bg-muted"}`}><Smartphone className="size-3.5" />Mobile</button>
          </div>
        </div>
        <div className={`mx-auto overflow-hidden rounded-2xl border bg-background shadow-sm transition-all ${previewDevice === "mobile" ? "max-w-[390px]" : "w-full"}`}>
          <LandingSections
            sections={drafts.map((d) => ({ id: d.key, type: d.type, content: d.content }))}
            landingPageId={id}
            primaryProductId={primaryProductId || null}
            settings={settings}
            preview
          />
          <RelatedProductsSection settings={settings.relatedProducts} primaryProduct={primaryProduct} />
        </div>
      </div>
    )}

    <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 p-3 backdrop-blur md:left-[var(--sidebar-width)]">
      <div className="mx-auto flex max-w-4xl items-center justify-end gap-3"><span className="text-xs text-muted-foreground">{dirty ? "You have unsaved changes" : "All changes saved"}</span>
        <button onClick={save} disabled={saving || !dirty} className="min-h-11 rounded-full bg-gradient-brand px-6 font-semibold text-primary-foreground disabled:opacity-50">{saving ? "Saving…" : "Save page"}</button></div>
    </div>
  </div>;
}

function HeroForm({ value: v, onChange }: { value: HeroContent; onChange: (c: HeroContent) => void }) {
  const [busy, setBusy] = useState(false);
  async function upload(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > 5 * 1024 * 1024) { toast.error("Please choose a picture under 5 MB."); return; }
    setBusy(true);
    try { onChange({ ...v, image: await uploadProductImage(f) }); } catch { toast.error("The picture couldn't be uploaded."); } finally { setBusy(false); }
  }
  return <>
    <div className={label}>Background picture <span className="font-normal text-muted-foreground">(best size 1920 × 700)</span>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        {v.image ? <img src={v.image} alt="" className="h-20 w-36 rounded-lg object-cover" /> : <div className="grid h-20 w-36 place-items-center rounded-lg bg-muted text-xs text-muted-foreground">No picture</div>}
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-full border px-3 text-sm hover:bg-muted"><ImagePlus className="h-4 w-4" />{busy ? "Uploading…" : v.image ? "Change picture" : "Upload picture"}<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} /></label>
        {v.image && <button type="button" onClick={() => onChange({ ...v, image: "" })} className="text-sm text-destructive underline">Remove</button>}
      </div></div>
    <label className={label}>Title<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
    <label className={label}>Subtitle<input value={v.subtitle} onChange={(e) => onChange({ ...v, subtitle: e.target.value })} className={`${field} mt-1`} /></label>
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={v.overlayMode} onChange={(e) => onChange({ ...v, overlayMode: e.target.checked })} className="size-4" />
      <span>Place text over the image (Promotional Banner Overlay — leave unchecked for product photos)</span>
    </label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={label}>Button text<input value={v.ctaText} onChange={(e) => onChange({ ...v, ctaText: e.target.value })} placeholder="Shop now" className={`${field} mt-1`} /></label>
      <label className={label}>Button link<input value={v.ctaLink} onChange={(e) => onChange({ ...v, ctaLink: e.target.value })} placeholder="/shop" className={`${field} mt-1`} /><span className="mt-1 block text-xs font-normal text-muted-foreground">A page on your site like /shop, or a full https:// link.</span></label>
    </div>
  </>;
}

function TextForm({ value: v, onChange }: { value: RichTextContent; onChange: (c: RichTextContent) => void }) {
  return <>
    <label className={label}>Heading<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
    <label className={label}>Text<textarea rows={6} value={v.body} onChange={(e) => onChange({ ...v, body: e.target.value })} className={`${field} mt-1`} /><span className="mt-1 block text-xs font-normal text-muted-foreground">Press Enter to start a new line.</span></label>
  </>;
}

function GridForm({ value: v, onChange }: { value: ProductGridContent; onChange: (c: ProductGridContent) => void }) {
  const catalog = useQuery(catalogQuery).data;
  const [search, setSearch] = useState("");
  const products = catalog?.products ?? [];
  const filtered = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())).slice(0, 50);
  const toggle = (pid: string) => onChange({ ...v, productIds: v.productIds.includes(pid) ? v.productIds.filter((x) => x !== pid) : [...v.productIds, pid].slice(0, 24) });
  return <>
    <label className={label}>Heading<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
    <div className="flex flex-wrap gap-2">
      {([["grid", "Grid layout"], ["carousel", "Carousel layout"]] as const).map(([ly, text]) => (
        <button key={ly} type="button" onClick={() => onChange({ ...v, layout: ly })} className={`min-h-9 rounded-full border px-3.5 text-xs font-medium ${v.layout === ly ? "border-primary bg-tint text-primary" : "hover:bg-muted"}`}>{text}</button>
      ))}
    </div>
    <div className="flex flex-wrap gap-2">{([["category", "Show a category"], ["manual", "Pick products myself"]] as const).map(([m, l]) => <button key={m} type="button" onClick={() => onChange({ ...v, mode: m })} className={`min-h-10 rounded-full border px-4 text-sm ${v.mode === m ? "border-primary bg-primary/15 font-semibold text-brand-deep" : "hover:bg-muted"}`}>{l}</button>)}</div>
    {v.mode === "category" ? <div className="grid gap-3 sm:grid-cols-2">
      <label className={label}>Category<select value={v.categoryId} onChange={(e) => onChange({ ...v, categoryId: e.target.value })} className={`${field} mt-1`}><option value="">All products (newest first)</option>{catalog?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className={label}>How many to show<input type="number" min={1} max={24} value={v.limit} onChange={(e) => onChange({ ...v, limit: Math.min(24, Math.max(1, Number(e.target.value) || 1)) })} className={`${field} mt-1`} /></label>
    </div> : <div>
      <p className="text-sm text-muted-foreground">{v.productIds.length} selected (up to 24). They show in the order you tick them.</p>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products…" className={`${field} mt-2`} />
      <ul className="mt-2 max-h-64 divide-y overflow-y-auto rounded-lg border">{filtered.map((p) => <li key={p.id}><label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm hover:bg-muted"><input type="checkbox" checked={v.productIds.includes(p.id)} onChange={() => toggle(p.id)} className="h-4 w-4" /><span className="truncate">{p.name}</span></label></li>)}
        {!filtered.length && <li className="p-3 text-sm text-muted-foreground">No products found.</li>}</ul>
    </div>}
  </>;
}

function BenefitsForm({ value: v, onChange }: { value: BenefitsContent; onChange: (c: BenefitsContent) => void }) {
  const setItem = (i: number, patch: Partial<BenefitsContent["items"][number]>) => onChange({ ...v, items: v.items.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  return <>
    <label className={label}>Heading<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
    <div className="space-y-3">{v.items.map((b, i) => { const Icon = BENEFIT_ICONS[b.icon]!; return <div key={i} className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center gap-2"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-brand-deep"><Icon className="h-5 w-5" /></span>
        <select value={b.icon} onChange={(e) => setItem(i, { icon: e.target.value })} aria-label="Icon" className={field}>{Object.keys(BENEFIT_ICONS).map((k) => <option key={k} value={k}>{ICON_LABELS[k]}</option>)}</select>
        <button type="button" onClick={() => onChange({ ...v, items: v.items.filter((_, j) => j !== i) })} aria-label="Remove item" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border text-destructive"><Trash2 className="h-4 w-4" /></button></div>
      <input value={b.title} onChange={(e) => setItem(i, { title: e.target.value })} placeholder="Title" className={field} />
      <input value={b.description} onChange={(e) => setItem(i, { description: e.target.value })} placeholder="Short description" className={field} />
    </div>; })}</div>
    {v.items.length < 4 && <button type="button" onClick={() => onChange({ ...v, items: [...v.items, { icon: "star", title: "", description: "" }] })} className="inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm hover:bg-muted"><Plus className="h-4 w-4" />Add item</button>}
  </>;
}

function ReviewsForm({ value: v, onChange }: { value: ReviewsContent; onChange: (c: ReviewsContent) => void }) {
  const setItem = (i: number, patch: Partial<ReviewsContent["items"][number]>) => onChange({ ...v, items: v.items.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  return <>
    <label className={label}>Heading<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
    <label className={label}>Subtitle<input value={v.subtitle} onChange={(e) => onChange({ ...v, subtitle: e.target.value })} placeholder="Verified feedback approved by our team." className={`${field} mt-1`} /></label>
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={v.allowSubmissions} onChange={(e) => onChange({ ...v, allowSubmissions: e.target.checked })} className="size-4" />
      <span>Allow shoppers to submit reviews on this page (held for your approval in <Link to="/admin/reviews" className="text-royal underline">Reviews</Link>)</span>
    </label>
    <p className="text-xs text-muted-foreground">You can also add highlighted customer quotes manually below.</p>
    <div className="space-y-3">{v.items.map((r, i) => <div key={i} className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center gap-2">
        <input value={r.name} onChange={(e) => setItem(i, { name: e.target.value })} placeholder="Customer name" className={field} />
        <button type="button" onClick={() => onChange({ ...v, items: v.items.filter((_, j) => j !== i) })} aria-label="Remove review" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border text-destructive"><Trash2 className="h-4 w-4" /></button>
      </div>
      <div className="flex gap-1" role="radiogroup" aria-label="Stars">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={r.rating === n} aria-label={`${n} stars`} onClick={() => setItem(i, { rating: n })} className="grid h-10 w-10 place-items-center rounded-md text-primary hover:bg-muted"><Star className={`h-5 w-5 ${n <= r.rating ? "fill-current" : "opacity-30"}`} /></button>)}</div>
      <textarea rows={3} value={r.text} onChange={(e) => setItem(i, { text: e.target.value })} placeholder="What the customer said" className={field} />
    </div>)}</div>
    {v.items.length < 6 && <button type="button" onClick={() => onChange({ ...v, items: [...v.items, { name: "", rating: 5, text: "" }] })} className="inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm hover:bg-muted"><Plus className="h-4 w-4" />Add review</button>}
  </>;
}

function CtaForm({ value: v, onChange }: { value: CtaContent; onChange: (c: CtaContent) => void }) {
  return <>
    <label className={label}>Headline<input value={v.title} onChange={(e) => onChange({ ...v, title: e.target.value })} className={`${field} mt-1`} /></label>
    <label className={label}>Short line<input value={v.subtitle} onChange={(e) => onChange({ ...v, subtitle: e.target.value })} className={`${field} mt-1`} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={label}>Button text<input value={v.ctaText} onChange={(e) => onChange({ ...v, ctaText: e.target.value })} placeholder="Shop Now" className={`${field} mt-1`} /></label>
      <label className={label}>Button link<input value={v.ctaLink} onChange={(e) => onChange({ ...v, ctaLink: e.target.value })} placeholder="/shop" className={`${field} mt-1`} /><span className="mt-1 block text-xs font-normal text-muted-foreground">A page on your site like /shop, or a full https:// link.</span></label>
    </div>
  </>;
}
