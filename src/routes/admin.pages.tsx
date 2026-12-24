import { pageHead } from "@/lib/seo";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FileText, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { RichTextEditor, cleanHtml } from "@/components/admin/RichTextEditor";
import { validatePage } from "@/lib/pages";
import type { Tables } from "@/lib/supabase/types";

export const Route = createFileRoute("/admin/pages")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/pages", title: "Content pages — Comfort Z Admin", description: "Manage content pages for your Comfort Z store.", noindex: true }), component: PagesAdmin });

type Page = Tables<"pages">;
type Draft = { id?: string; title: string; slug: string; content: string; is_published: boolean };
const blank: Draft = { title: "", slug: "", content: "", is_published: true };
const field = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";

function PagesAdmin() {
  const qc = useQueryClient();
  const pages = useQuery({ queryKey: ["admin", "pages"], queryFn: async () => {
    const { data, error } = await supabase.from("pages").select("*").order("sort_order").order("title");
    if (error) throw error;
    return data;
  } });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string>();
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin", "pages"] }), qc.invalidateQueries({ queryKey: ["pages"] })]);
  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const v = validatePage(d);
      if (!v.ok) throw new Error(v.error);
      const row = { title: d.title.trim(), slug: v.slug, content: cleanHtml(d.content), is_published: d.is_published };
      const { data, error } = d.id ? await supabase.from("pages").update(row).eq("id", d.id).select().single() : await supabase.from("pages").insert({ ...row, sort_order: pages.data?.length ?? 0 }).select().single();
      if (error) throw new Error(error.code === "23505" ? "Another page already uses this web address." : "The page couldn't be saved.");
      return data;
    },
    onSuccess: async (p) => { toast.success("Page saved"); setError(undefined); setDraft(toDraft(p)); await refresh(); },
    onError: (e) => setError(e instanceof Error ? e.message : "The page couldn't be saved."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("pages").delete().eq("id", id); if (error) throw new Error("The page couldn't be deleted."); },
    onSuccess: async () => { toast.success("Page deleted"); setDraft(null); await refresh(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The page couldn't be deleted."),
  });

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-extrabold text-brand-deep">Pages</h1><p className="text-sm text-muted-foreground">Policy and information pages, linked in the shop footer.</p></div>
      <button onClick={() => { setDraft({ ...blank }); setError(undefined); }} className="inline-flex items-center gap-2 rounded-full bg-gradient-brand px-4 py-2 text-sm font-semibold text-primary-foreground"><Plus className="h-4 w-4" />New page</button>
    </div>
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <ul className="space-y-1 self-start rounded-xl border bg-card p-2 shadow-sm">
        {pages.isLoading && <li className="p-3 text-sm text-muted-foreground">Loading…</li>}
        {pages.isError && <li className="p-3 text-sm text-destructive">Pages couldn't load.</li>}
        {pages.data?.length === 0 && <li className="p-3 text-sm text-muted-foreground">No pages yet.</li>}
        {pages.data?.map((p) => <li key={p.id}><button onClick={() => { setDraft(toDraft(p)); setError(undefined); }} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted ${draft?.id === p.id ? "bg-muted font-semibold" : ""}`}><FileText className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 truncate">{p.title}</span>{!p.is_published && <span className="rounded bg-muted px-1.5 text-xs text-muted-foreground">Draft</span>}</button></li>)}
      </ul>
      {!draft ? <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">Choose a page to edit, or create a new one.</div> :
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(draft); }} noValidate className="min-w-0 space-y-5 rounded-xl border bg-card p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="title" className="mb-1 block text-sm font-semibold">Title</label><input id="title" className={field} maxLength={120} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Return Policy" /></div>
          <div><label htmlFor="slug" className="mb-1 block text-sm font-semibold">Web address</label><div className="flex items-center gap-1 text-sm text-muted-foreground"><span>/page/</span><input id="slug" className={field} maxLength={80} value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} placeholder="return-policy" /></div></div>
        </div>
        <div><p className="mb-1 text-sm font-semibold">Content</p><RichTextEditor key={draft.id ?? "new"} value={draft.content} onChange={(content) => setDraft((d) => d && { ...d, content })} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.is_published} onChange={(e) => setDraft({ ...draft, is_published: e.target.checked })} className="h-4 w-4" />Published — visible in the shop and footer</label>
        {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={save.isPending} className="rounded-full bg-gradient-brand px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{save.isPending ? "Saving…" : "Save page"}</button>
          {draft.id && draft.is_published && <a href={`/page/${draft.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ExternalLink className="h-4 w-4" />View page</a>}
          {draft.id && <button type="button" onClick={() => { if (window.confirm("Delete this page? This can't be undone.")) remove.mutate(draft.id!); }} className="ml-auto inline-flex items-center gap-1 text-sm text-destructive"><Trash2 className="h-4 w-4" />Delete</button>}
        </div>
      </form>}
    </div>
  </div>;
}
const toDraft = (p: Page): Draft => ({ id: p.id, title: p.title, slug: p.slug, content: p.content, is_published: p.is_published });
