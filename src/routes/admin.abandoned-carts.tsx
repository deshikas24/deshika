import { pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { formatDateTime } from "@/lib/dates";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase/client";
import { catalogQuery } from "@/lib/catalog.queries";
import { formatBDT, variantLabel, variantPrice } from "@/lib/catalog";
import { readCart } from "@/lib/checkout";

export const Route = createFileRoute("/admin/abandoned-carts")({ staticData: { sitemap: false },
  head: () => pageHead({ path: "/admin/abandoned-carts", title: "Abandoned carts — Comfort Z Admin", description: "Manage abandoned carts for your Comfort Z store.", noindex: true }),
  component: AbandonedCartsPage,
});

function AbandonedCartsPage() {
  const catalog = useQuery(catalogQuery).data;
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-abandoned-carts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("abandoned_carts").select("id, user_email, cart_data, is_recovered, created_at, updated_at").eq("is_recovered", false).order("updated_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data;
    },
  });
  const rows = (data ?? []).map((r) => {
    const lines = readCart(JSON.stringify(r.cart_data)).map((l) => {
      const p = catalog?.products.find((x) => x.id === l.productId);
      const v = catalog?.variants.find((x) => x.id === l.variantId);
      const name = p ? `${p.name}${v ? ` (${variantLabel(v)})` : ""}` : "Removed product";
      return { key: `${l.productId}:${l.variantId ?? ""}`, name, quantity: l.quantity, total: p ? variantPrice(p, v) * l.quantity : 0 };
    });
    return { ...r, lines, value: lines.reduce((n, l) => n + l.total, 0) };
  }).filter((r) => r.lines.length > 0);
  const when = (iso: string) => formatDateTime(iso);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-deep">Abandoned Carts</h1>
        <p className="text-sm text-muted-foreground">Carts from signed-in customers who haven't placed an order yet. Guest carts can't be tracked. Carts disappear from here once the customer orders.</p>
      </div>
      {isLoading ? <p className="text-muted-foreground">Loading…</p>
        : error ? <p className="text-destructive">Abandoned carts couldn't be loaded. Please refresh.</p>
        : !rows.length ? <div className="rounded-xl border bg-card p-8 text-center text-muted-foreground shadow-sm">No abandoned carts right now.</div>
        : (
          <div className="space-y-3">
            {rows.map((r) => (
              <article key={r.id} className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0"><p className="break-all font-semibold">{r.user_email}</p><p className="text-xs text-muted-foreground">Last updated {when(r.updated_at)} · started {when(r.created_at)}</p></div>
                  <p className="font-bold text-brand-deep">{formatBDT(r.value)}</p>
                </div>
                <ul className="mt-3 divide-y text-sm">
                  {r.lines.map((l) => <li key={l.key} className="flex justify-between gap-3 py-1.5"><span className="min-w-0">{l.name} × {l.quantity}</span><span className="shrink-0 text-muted-foreground">{formatBDT(l.total)}</span></li>)}
                </ul>
              </article>
            ))}
          </div>
        )}
    </div>
  );
}
