import { pageHead } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase/client";
import { requireUserId } from "@/lib/account";
import { formatBDT } from "@/lib/catalog";
import { PAYMENT_LABELS } from "@/lib/shipping";
import { formatDate } from "@/lib/dates";
import { orderLabel, statusStyles } from "@/lib/admin";

export const Route = createFileRoute("/account/orders/")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/account/orders", title: "My orders — Comfort Z", description: "View my orders for your Comfort Z account.", noindex: true }), component: MyOrders });

function MyOrders() {
  const { user } = useAuth();
  const { data, isPending, error } = useQuery({
    queryKey: ["account", user?.id, "orders"],
    enabled: !!user,
    queryFn: async () => {
      const uid = await requireUserId();
      const { data, error } = await supabase.from("orders").select("id, order_number, created_at, total, payment_method, status").eq("user_id", uid).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-brand-deep">My Orders</h1>
      {isPending ? <p className="text-muted-foreground">Loading…</p>
        : error ? <p className="text-destructive">Your orders couldn't be loaded. Please refresh.</p>
        : !data?.length ? (
          <div className="rounded-xl border bg-card p-8 text-center shadow-sm">
            <p className="text-muted-foreground">You haven't placed any orders yet.</p>
            <Link to="/shop" className="mt-4 inline-block rounded-full bg-gradient-brand px-5 py-2 text-sm font-semibold text-primary-foreground">Start shopping</Link>
          </div>
        ) : (
          <ul className="divide-y rounded-xl border bg-card shadow-sm">
            {data.map((o) => (
              <li key={o.id}>
                <Link to="/account/orders/$orderId" params={{ orderId: o.id }} className="grid grid-cols-2 gap-2 p-4 text-sm hover:bg-muted/50 sm:grid-cols-5 sm:items-center">
                  <span className="font-mono font-semibold">{orderLabel(o)}</span>
                  <span className="text-muted-foreground">{formatDate(o.created_at)}</span>
                  <span className="font-semibold">{formatBDT(Number(o.total))}</span>
                  <span>{PAYMENT_LABELS[o.payment_method] ?? o.payment_method}</span>
                  <span><span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyles[o.status] ?? ""}`}>{o.status}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
