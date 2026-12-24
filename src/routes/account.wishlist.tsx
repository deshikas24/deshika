import { pageHead } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { catalogQuery } from "@/lib/catalog.queries";
import { useWishlist } from "@/lib/wishlist";
import { ProductCard } from "@/components/ProductCard";

export const Route = createFileRoute("/account/wishlist")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/account/wishlist", title: "My wishlist — Comfort Z", description: "View my wishlist for your Comfort Z account.", noindex: true }), component: WishlistPage });

function WishlistPage() {
  const { ids, ready } = useWishlist();
  const { data, isLoading } = useQuery(catalogQuery);
  const products = (data?.products ?? []).filter((p) => p.is_active && ids.includes(p.id));
  const catName = (id: string | null) => data?.categories.find((c) => c.id === id)?.name;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-brand-deep">My Wishlist</h1>
      {!ready || isLoading ? <p className="text-muted-foreground">Loading…</p>
        : !products.length ? (
          <div className="rounded-xl border bg-card p-8 text-center shadow-sm">
            <p className="text-muted-foreground">You haven't saved anything yet. Tap the heart on any product to save it here.</p>
            <Link to="/shop" className="mt-4 inline-block rounded-full bg-gradient-brand px-5 py-2 text-sm font-semibold text-primary-foreground">Browse the shop</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3">
            {products.map((p) => <ProductCard key={p.id} product={p} category={catName(p.category_id)} />)}
          </div>
        )}
    </div>
  );
}
