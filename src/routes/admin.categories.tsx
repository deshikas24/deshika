import { pageHead } from "@/lib/seo";
import { categoryIcon } from "@/lib/category-icon";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { inputCls } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { removeStoredImages, uploadProductImage } from "@/lib/product-admin.api";
import { slugify } from "@/lib/product-admin";
import { validateCategoryIcon } from "@/lib/category-admin";

export const Route = createFileRoute("/admin/categories")({ staticData: { sitemap: false },
  head: () => pageHead({ path: "/admin/categories", title: "Categories — Comfort Z Admin", description: "Manage categories for your Comfort Z store.", noindex: true }),
  component: CategoriesPage,
});

type Row = { id: string; name: string; slug: string; image_url: string | null; sort_order: number; is_active: boolean; show_on_homepage: boolean };
type Form = { id?: string; name: string; slug: string; image_url: string | null; sort_order: string; is_active: boolean; show_on_homepage: boolean };
const empty: Form = { name: "", slug: "", image_url: null, sort_order: "0", is_active: true, show_on_homepage: true };

function CategoriesPage() {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["admin", "categories-full"],
    queryFn: async () => {
      const [c, p] = await Promise.all([
        supabase.from("categories").select("id, name, slug, image_url, sort_order, is_active, show_on_homepage").order("sort_order").order("name"),
        supabase.from("products").select("category_id"),
      ]);
      if (c.error) throw c.error;
      const counts = new Map<string, number>();
      for (const r of p.data ?? []) if (r.category_id) counts.set(r.category_id, (counts.get(r.category_id) ?? 0) + 1);
      return (c.data as Row[]).map((r) => ({ ...r, count: counts.get(r.id) ?? 0 }));
    },
  });
  const [form, setForm] = useState<Form | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin"] }), qc.invalidateQueries({ queryKey: ["catalog"] })]);
  const open = (r?: Row) => { setFile(null); setForm(r ? { ...r, sort_order: String(r.sort_order) } : { ...empty, sort_order: String(list.data?.length ?? 0) }); };

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const name = form.name.trim();
    const slug = slugify(form.slug || form.name);
    const order = Number.parseInt(form.sort_order, 10);
    if (!name) return void toast.error("Enter a category name.");
    if (!slug) return void toast.error("Enter a web address (slug).");
    if (!Number.isFinite(order) || order < 0) return void toast.error("Order must be 0 or more.");
    setBusy(true);
    let uploaded: string | null = null;
    try {
      if (file) uploaded = await uploadProductImage(file);
      const old = form.image_url;
      const payload = { name, slug, sort_order: order, is_active: form.is_active, show_on_homepage: form.show_on_homepage, image_url: uploaded ?? form.image_url };
      const { error } = form.id ? await supabase.from("categories").update(payload).eq("id", form.id) : await supabase.from("categories").insert(payload);
      if (error) throw new Error(error.code === "23505" ? "That web address is already used." : "The category couldn't be saved.");
      if (uploaded && old) await removeStoredImages([old]).catch(() => undefined);
      toast.success("Category saved");
      setForm(null);
      await refresh();
    } catch (err) {
      if (uploaded) await removeStoredImages([uploaded]).catch(() => undefined);
      toast.error(err instanceof Error ? err.message : "Something went wrong.");
    } finally { setBusy(false); }
  }

  async function remove(r: Row & { count: number }) {
    const note = r.count ? ` Its ${r.count} product(s) will stay in the shop with no category.` : "";
    if (!confirm(`Delete "${r.name}"?${note}`)) return;
    const { error } = await supabase.from("categories").delete().eq("id", r.id);
    if (error) return void toast.error("The category couldn't be deleted.");
    if (r.image_url) await removeStoredImages([r.image_url]).catch(() => undefined);
    toast.success("Category deleted");
    await refresh();
  }

  const icon = (url: string | null, name: string) => (
    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-pastel-2 ring-1 ring-border">
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <CatIcon name={name} />}
    </span>
  );
  const status = (a: boolean) => <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${a ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}>{a ? "Active" : "Inactive"}</span>;

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold text-brand-deep">Categories</h1><p className="text-sm text-muted-foreground">Inactive categories are hidden from shoppers.</p></div>
        <Button onClick={() => open()}><Plus className="size-4" />Add category</Button>
      </div>
      {list.isLoading ? <p className="text-muted-foreground">Loading…</p> : list.isError ? <p className="text-destructive">Categories couldn't load.</p> : !list.data?.length ? <p className="text-muted-foreground">No categories yet.</p> : <>
        <ul className="space-y-3 md:hidden">
          {list.data.map((r) => <li key={r.id} className="flex items-center gap-3 rounded-xl border bg-card p-3 shadow-sm">
            {icon(r.image_url, r.name)}
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{r.name}</p><p className="truncate text-xs text-muted-foreground">/{r.slug} · {r.count} products · order {r.sort_order}</p><div className="mt-1">{status(r.is_active)}</div></div>
            <Button variant="ghost" size="icon" aria-label={`Edit ${r.name}`} onClick={() => open(r)}><Pencil className="size-4" /></Button>
            <Button variant="ghost" size="icon" aria-label={`Delete ${r.name}`} className="text-destructive" onClick={() => remove(r)}><Trash2 className="size-4" /></Button>
          </li>)}
        </ul>
        <div className="hidden overflow-x-auto rounded-xl border bg-card shadow-sm md:block">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground"><tr><th className="p-3">Icon</th><th className="p-3">Name</th><th className="p-3">Slug</th><th className="p-3">Products</th><th className="p-3">Order</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr></thead>
            <tbody>{list.data.map((r) => <tr key={r.id} className="border-t">
              <td className="p-3">{icon(r.image_url, r.name)}</td><td className="p-3 font-semibold">{r.name}</td><td className="p-3 text-muted-foreground">{r.slug}</td><td className="p-3">{r.count}</td><td className="p-3">{r.sort_order}</td><td className="p-3">{status(r.is_active)}</td>
              <td className="p-3 text-right"><Button variant="ghost" size="sm" onClick={() => open(r)}><Pencil className="size-4" />Edit</Button><Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove(r)}><Trash2 className="size-4" />Delete</Button></td>
            </tr>)}</tbody>
          </table>
        </div>
      </>}

      <Dialog open={!!form} onOpenChange={(o) => !o && !busy && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{form?.id ? "Edit category" : "Add category"}</DialogTitle></DialogHeader>
          {form && <form onSubmit={save} className="space-y-4">
            <label className="block text-sm font-semibold">Category name<input className={`${inputCls} mt-1`} value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value, slug: form.id ? form.slug : slugify(e.target.value) })} /></label>
            <label className="block text-sm font-semibold">Web address (slug)<input className={`${inputCls} mt-1`} value={form.slug} maxLength={80} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></label>
            <div className="text-sm font-semibold">Icon / logo
              <label className="mt-1 flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-input p-3 font-normal text-muted-foreground hover:border-primary">
                {file ? <img src={URL.createObjectURL(file)} alt="" className="size-12 rounded-full object-cover" /> : form.image_url ? <img src={form.image_url} alt="" className="size-12 rounded-full object-cover" /> : <ImagePlus className="size-8" />}
                <span className="text-xs">SVG, PNG, JPG or WebP, up to 2 MB</span>
                <input type="file" accept="image/svg+xml,image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const p = validateCategoryIcon(f); if (p) toast.error(p); else setFile(f); }} />
              </label>
            </div>
            <label className="block text-sm font-semibold">Display order<input inputMode="numeric" className={`${inputCls} mt-1`} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></label>
            <label className="flex items-center justify-between gap-3 text-sm font-semibold">Active (visible in shop)<Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} /></label>
            <label className="flex items-center justify-between gap-3 text-sm font-semibold">Show in homepage slider<Switch checked={form.show_on_homepage} onCheckedChange={(v) => setForm({ ...form, show_on_homepage: v })} /></label>
            <Button type="submit" disabled={busy} className="w-full">{busy ? "Saving…" : "Save category"}</Button>
          </form>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CatIcon({ name }: { name: string }) {
  const Icon = categoryIcon(name);
  return <Icon className="size-5 text-brand-deep" strokeWidth={1.75} aria-hidden />;
}
