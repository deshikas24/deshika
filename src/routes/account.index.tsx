import { pageHead } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase/client";
import { orderSummary, requireUserId } from "@/lib/account";

export const Route = createFileRoute("/account/")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/account", title: "Account dashboard — Comfort Z", description: "View account dashboard for your Comfort Z account.", noindex: true }), component: Dashboard });

function Dashboard() {
  const { user } = useAuth();
  const { data, isPending, error } = useQuery({
    queryKey: ["account", user?.id, "dashboard"],
    enabled: !!user,
    queryFn: async () => {
      const uid = await requireUserId();
      const [profile, orders] = await Promise.all([
        supabase.from("profiles").select("full_name").eq("id", uid).maybeSingle(),
        supabase.from("orders").select("status").eq("user_id", uid),
      ]);
      if (orders.error) throw orders.error;
      return { name: profile.data?.full_name ?? "", ...orderSummary(orders.data ?? []) };
    },
  });
  if (isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (error || !data) return <p className="text-destructive">Your account couldn't be loaded. Please refresh.</p>;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-brand-deep">Welcome back{data.name ? `, ${data.name}` : ""}!</h1>
        <p className="text-sm text-muted-foreground">Here's a quick look at your orders.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label="Total orders" value={data.total} />
        <Stat label="Pending orders" value={data.pending} />
      </div>
      <div className="flex flex-wrap gap-3">
        <Link to="/account/orders" className="rounded-full bg-gradient-brand px-5 py-2 text-sm font-semibold text-primary-foreground">View my orders</Link>
        <Link to="/shop" className="rounded-full border px-5 py-2 text-sm font-semibold hover:bg-muted">Continue shopping</Link>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card p-5 shadow-sm">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-extrabold text-brand-deep">{value}</p>
    </div>
  );
}
