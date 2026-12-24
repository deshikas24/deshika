import { pageHead } from "@/lib/seo";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { ProductForm } from "@/components/admin/ProductForm";
import { createProduct, removeStoredImages, saveVariants, resolveImageSlots } from "@/lib/product-admin.api";

export const Route = createFileRoute("/admin/products/new")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/products/new", title: "Add product — Comfort Z Admin", description: "Manage add product for your Comfort Z store.", noindex: true }), component: NewProduct });

function NewProduct() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  return (
    <div className="space-y-6">
      <Link to="/admin/products" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />All products</Link>
      <h1 className="text-2xl font-extrabold text-brand-deep">Add product</h1>
      <ProductForm
        submitLabel="Save product"
        onSubmit={async (data, slots, variants) => {
          const { urls, uploaded } = await resolveImageSlots(slots);
          let id: string;
          try { id = await createProduct(data, urls); }
          catch (e) { await removeStoredImages(uploaded).catch(() => undefined); throw e; }
          await saveVariants(id, variants, []);
          toast.success("Product saved");
          await Promise.all([qc.invalidateQueries({ queryKey: ["admin"] }), qc.invalidateQueries({ queryKey: ["catalog"] })]);
          navigate({ to: "/admin/products" });
        }}
      />
    </div>
  );
}
