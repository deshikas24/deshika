import { pageHead } from "@/lib/seo";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { formatBDT } from "@/lib/catalog";
import { deleteProduct } from "@/lib/product-admin.api";
import { ProductImage } from "@/components/ProductImage";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/admin/products/")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/products", title: "Products — Comfort Z Admin", description: "Manage products for your Comfort Z store.", noindex: true }), component: ProductsPage });

function ProductsPage() {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "draft" | "low" | "out">("all");
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("id, name, price, stock, is_active, images").order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return data;
    },
  });
  const remove = useMutation({
    mutationFn: (p: { id: string; images: string[] }) => deleteProduct(p.id, p.images),
    onSuccess: () => { toast.success("Product deleted"); qc.invalidateQueries({ queryKey: ["admin"] }); qc.invalidateQueries({ queryKey: ["catalog"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The product couldn't be deleted."),
  });
  const q = query.trim().toLowerCase();
  const items = (data ?? []).filter((p) => {
    if (filter === "active" && !p.is_active) return false;
    if (filter === "draft" && p.is_active) return false;
    if (filter === "low" && !(p.stock > 0 && p.stock <= 5)) return false;
    if (filter === "out" && p.stock > 0) return false;
    return !q || p.name.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-black text-foreground">Products</h1><p className="text-sm text-muted-foreground">Add, edit and manage inventory in seconds.</p></div>
        <Link to="/admin/products/new" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary-hover"><Plus className="h-4 w-4" />Add product</Link>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          {([
            ["all", "All"],
            ["active", "Active"],
            ["draft", "Draft"],
            ["low", "Low stock"],
            ["out", "Out of stock"],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setFilter(id)} aria-pressed={filter === id}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${filter === id ? "bg-primary text-primary-foreground shadow-sm" : "border border-border bg-card text-foreground hover:border-royal hover:text-royal"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex w-full items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 shadow-sm sm:w-64">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products…" aria-label="Search products" className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground sm:text-sm" />
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-card">
        {error ? <p className="p-4 text-destructive">Couldn't load products.</p> : isLoading ? <p className="p-4 text-muted-foreground">Loading…</p> : !items.length ? <p className="p-8 text-center text-muted-foreground">No matching products.</p> : (
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr><th className="p-3">Image</th><th className="p-3">Name</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y">
              {items.map((p) => (
                <tr key={p.id} className="hover:bg-muted/30">
                  <td className="p-3"><ProductImage src={p.images[0]} alt={p.name} className="h-12 w-12 rounded-md object-cover" /></td>
                  <td className="p-3 font-semibold"><Link to="/admin/products/$id" params={{ id: p.id }} className="hover:text-primary">{p.name}</Link></td>
                  <td className="p-3">{formatBDT(Number(p.price))}</td>
                  <td className={`p-3 ${p.stock === 0 ? "font-semibold text-destructive" : ""}`}>{p.stock}</td>
                  <td className="p-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.is_active ? "bg-primary/15 text-brand-deep" : "bg-muted text-muted-foreground"}`}>{p.is_active ? "Active" : "Draft"}</span></td>
                  <td className="p-3">
                    <div className="flex justify-end gap-2">
                      <Link to="/admin/products/$id" params={{ id: p.id }} aria-label={`Edit ${p.name}`} className="rounded-md border p-2 hover:bg-muted"><Pencil className="h-4 w-4" /></Link>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <button aria-label={`Delete ${p.name}`} disabled={remove.isPending} className="rounded-md border p-2 text-destructive hover:bg-destructive/10 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete “{p.name}”?</AlertDialogTitle>
                            <AlertDialogDescription>This removes the product and its photos from your shop. Past orders keep their details. This can't be undone.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => remove.mutate({ id: p.id, images: p.images })} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
