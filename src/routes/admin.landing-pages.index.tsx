import { pageHead } from "@/lib/seo";
import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { catalogQuery } from "@/lib/catalog.queries";
import { defaultContent, landingSlug } from "@/lib/landing";
import { ConfirmButton } from "@/components/admin/ConfirmButton";

export const Route = createFileRoute("/admin/landing-pages/")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/landing-pages", title: "Landing pages — Comfort Z Admin", description: "Manage landing pages for your Comfort Z store.", noindex: true }), component: LandingList });
const field = "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base outline-none focus:ring-2 focus:ring-ring sm:text-sm";

function LandingList() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["admin", "landing-pages"], queryFn: async () => {
    const { data, error } = await supabase.from("landing_pages").select("*").order("created_at", { ascending: false });
    if (error) throw error; return data;
  } });
  const catalog = useQuery(catalogQuery).data;
  const products = catalog?.products ?? [];
  const productById = new Map(products.map((p) => [p.id, p]));
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [productId, setProductId] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin", "landing-pages"] }), qc.invalidateQueries({ queryKey: ["landing"] })]);
  const create = useMutation({
    mutationFn: async () => {
      const s = landingSlug(slug || title);
      if (!title.trim()) throw new Error("Please give the page a title.");
      if (!s) throw new Error("Please enter a web address using letters or numbers.");
      const { data, error } = await supabase.from("landing_pages").insert({
        title: title.trim().slice(0, 150),
        slug: s,
        product_id: productId || null,
      }).select("id").single();
      if (error) throw new Error(error.code === "23505" ? "Another page already uses this web address." : "The page couldn't be created.");
      if (productId) {
        const hero = { ...(defaultContent("product_showcase") as Record<string, unknown>), productId };
        await supabase.from("landing_page_sections").insert({
          landing_page_id: data.id,
          section_type: "product_showcase",
          content_json: hero as never,
          display_order: 0,
        });
      }
      return data.id;
    },
    onSuccess: async (id) => { toast.success("Landing page created"); await refresh(); navigate({ to: "/admin/landing-pages/$id", params: { id } }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const duplicate = useMutation({
    mutationFn: async (sourceId: string) => {
      const { data: src, error } = await supabase.from("landing_pages").select("*").eq("id", sourceId).single();
      if (error || !src) throw new Error("Couldn't read the page to copy.");
      const { data: secs, error: e2 } = await supabase.from("landing_page_sections").select("*").eq("landing_page_id", sourceId).order("display_order");
      if (e2) throw new Error("Couldn't read the page sections.");
      const suffix = Math.random().toString(36).slice(2, 6);
      const copySlug = landingSlug(`${src.slug}-copy-${suffix}`);
      const { data: created, error: e3 } = await supabase.from("landing_pages").insert({
        title: `${src.title} (Copy)`.slice(0, 150),
        slug: copySlug,
        is_published: false,
        product_id: src.product_id,
        settings_json: src.settings_json,
      }).select("id").single();
      if (e3 || !created) throw new Error("Couldn't create the copy.");
      if (secs?.length) {
        const { error: e4 } = await supabase.from("landing_page_sections").insert(
          secs.map((sec, idx) => ({
            landing_page_id: created.id,
            section_type: sec.section_type,
            content_json: sec.content_json,
            display_order: idx,
          }))
        );
        if (e4) throw new Error("Page copied, but sections couldn't be copied.");
      }
      return created.id;
    },
    onSuccess: async (id) => { toast.success("Page duplicated as draft"); await refresh(); navigate({ to: "/admin/landing-pages/$id", params: { id } }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const toggle = useMutation({
    mutationFn: async ({ id, pub }: { id: string; pub: boolean }) => { const { error } = await supabase.from("landing_pages").update({ is_published: pub }).eq("id", id); if (error) throw error; return pub; },
    onSuccess: (pub) => { toast.success(pub ? "Page is now live" : "Page hidden"); refresh(); }, onError: () => toast.error("Couldn't update the page."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("landing_pages").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { toast.success("Page deleted"); refresh(); }, onError: () => toast.error("Couldn't delete the page."),
  });

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-extrabold text-brand-deep">Landing Pages</h1><p className="text-sm text-muted-foreground">Create focused product landing pages linked to your catalog — no coding needed.</p></div>
    <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="grid gap-3 rounded-xl border bg-card p-4 shadow-sm lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
      <label className="text-sm font-medium">Primary product <span className="font-normal text-muted-foreground">(optional)</span>
        <select value={productId} onChange={(e) => {
          const pid = e.target.value;
          setProductId(pid);
          const p = productById.get(pid);
          if (p && !title.trim()) { setTitle(p.name); if (!slugTouched) setSlug(landingSlug(p.name)); }
        }} className={`${field} mt-1`}>
          <option value="">— Pick a product —</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">Page title<input value={title} onChange={(e) => { setTitle(e.target.value); if (!slugTouched) setSlug(landingSlug(e.target.value)); }} placeholder="Awei Power Bank Offer" className={`${field} mt-1`} /></label>
      <label className="text-sm font-medium">Web address<div className="mt-1 flex items-center rounded-lg border border-input bg-background focus-within:ring-2 focus-within:ring-ring"><span className="pl-3 text-sm text-muted-foreground">/landing/</span><input value={slug} onChange={(e) => { setSlugTouched(true); setSlug(e.target.value); }} onBlur={() => setSlug(landingSlug(slug))} placeholder="awei-power-bank" className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-base outline-none sm:text-sm" /></div></label>
      <button disabled={create.isPending} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-full bg-gradient-brand px-5 font-semibold text-primary-foreground disabled:opacity-60"><Plus className="h-4 w-4" />Create page</button>
    </form>
    {q.isLoading ? <p className="text-muted-foreground">Loading…</p> : q.isError ? <p className="text-destructive">Pages couldn't load.</p> : !q.data?.length ? <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">No landing pages yet. Create your first one above.</p> :
    <ul className="space-y-3">{q.data.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4 shadow-sm">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{p.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          /landing/{p.slug}
          {p.product_id && productById.get(p.product_id) ? ` · ${productById.get(p.product_id)!.name}` : ""}
        </p>
      </div>
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p.is_published ? "bg-primary/15 text-brand-deep" : "bg-muted text-muted-foreground"}`}>{p.is_published ? "Live" : "Draft"}</span>
      <div className="flex w-full flex-wrap gap-2 sm:w-auto">
        <Link to="/admin/landing-pages/$id" params={{ id: p.id }} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-gradient-brand px-3 text-sm font-semibold text-primary-foreground"><Pencil className="h-4 w-4" />Edit</Link>
        <button type="button" onClick={() => duplicate.mutate(p.id)} disabled={duplicate.isPending} className="inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm hover:bg-muted"><Copy className="h-4 w-4" />Duplicate</button>
        <button onClick={() => toggle.mutate({ id: p.id, pub: !p.is_published })} className="inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm hover:bg-muted">{p.is_published ? <><EyeOff className="h-4 w-4" />Unpublish</> : <><Eye className="h-4 w-4" />Publish</>}</button>
        {p.is_published && <a href={`/landing/${p.slug}`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm hover:bg-muted"><ExternalLink className="h-4 w-4" />View</a>}
        <ConfirmButton
          title={`Delete "${p.title}"?`}
          description="This permanently removes the landing page and all of its sections."
          confirmLabel="Delete page"
          onConfirm={() => remove.mutate(p.id)}
          className="inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm text-destructive hover:bg-destructive/10"
        >
          <Trash2 className="h-4 w-4" />Delete
        </ConfirmButton>
      </div></li>)}</ul>}
  </div>;
}
