import { pageHead } from "@/lib/seo";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { ProductForm } from "@/components/admin/ProductForm";
import { removeStoredImages, saveVariants, updateProduct, resolveImageSlots } from "@/lib/product-admin.api";

export const Route = createFileRoute("/admin/products/$id")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/products/$id", title: "Edit product — Comfort Z Admin", description: "Manage edit product for your Comfort Z store.", noindex: true }), component: EditProduct });

function EditProduct() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "product", id],
    queryFn: async () => {
      const [{ data, error }, opts] = await Promise.all([
        supabase.from("products").select("*").eq("id", id).maybeSingle(),
        supabase.from("product_variants").select("*").eq("product_id", id).order("sort_order"),
      ]);
      if (error || opts.error) throw error ?? opts.error;
      return data ? { ...data, variants: opts.data } : null;
    },
  });

  return (
    <div className="space-y-6">
      <Link to="/admin/products" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />All products</Link>
      <h1 className="text-2xl font-extrabold text-brand-deep">Edit product</h1>
      {isLoading ? <p className="text-muted-foreground">Loading…</p> : error || !data ? <p className="text-destructive">Product not found.</p> : (
        <ProductForm
          key={data.id}
          product={data}
          variants={data.variants}
          submitLabel="Save changes"
          onSubmit={async (values, slots, variants) => {
            const { urls: images, uploaded } = await resolveImageSlots(slots);
            try { await updateProduct(data.id, values, images); }
            catch (e) { await removeStoredImages(uploaded).catch(() => undefined); throw e; }
            await saveVariants(data.id, variants, data.variants.map((v) => v.id));
            const dropped = data.images.filter((u) => !images.includes(u));
            if (dropped.length) await removeStoredImages(dropped).catch(() => undefined);
            toast.success("Product saved");
            await Promise.all([qc.invalidateQueries({ queryKey: ["admin"] }), qc.invalidateQueries({ queryKey: ["catalog"] })]);
            navigate({ to: "/admin/products" });
          }}
        />
      )}
    </div>
  );
}
