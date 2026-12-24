import { pageHead } from "@/lib/seo";
import { useAuth } from "@/lib/auth";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { requireUserId } from "@/lib/account";
import { formatBDT } from "@/lib/catalog";
import { AREA_LABELS, PAYMENT_LABELS } from "@/lib/shipping";
import { formatDateTime } from "@/lib/dates";
import { orderLabel, statusStyles } from "@/lib/admin";
import { ReturnRequestBox } from "@/components/ReturnRequestBox";

export const Route = createFileRoute("/account/orders/$orderId")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/account/orders/$orderId", title: "Your order details — Comfort Z", description: "View your order details for your Comfort Z account.", noindex: true }), component: MyOrder });

function MyOrder() {
  const { orderId } = Route.useParams();
  const { user } = useAuth();
  const { data, isPending, error } = useQuery({
    queryKey: ["account", user?.id, "order", orderId],
    enabled: !!user,
    queryFn: async () => {
      const uid = await requireUserId();
      const { data, error } = await supabase.from("orders").select("*, order_items(id, product_name, unit_price, quantity)").eq("id", orderId).eq("user_id", uid).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (error || !data) return <div className="space-y-3"><p className="text-destructive">Order not found.</p><Link to="/account/orders" className="text-sm underline">Back to my orders</Link></div>;
  return (
    <div className="space-y-6">
      <Link to="/account/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />My orders</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold text-brand-deep">Order {orderLabel(data)}</h1><p className="text-sm text-muted-foreground">{formatDateTime(data.created_at)}</p></div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${statusStyles[data.status] ?? ""}`}>{data.status}</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border bg-card shadow-sm lg:col-span-2">
          <h2 className="border-b p-4 font-bold">Items</h2>
          <ul className="divide-y">
            {data.order_items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 p-4 text-sm"><span>{i.product_name} <span className="text-muted-foreground">× {i.quantity}</span></span><span className="font-semibold">{formatBDT(Number(i.unit_price) * i.quantity)}</span></li>
            ))}
          </ul>
          <div className="flex justify-between border-t p-4 text-sm"><span>Delivery ({AREA_LABELS[data.delivery_area] ?? data.delivery_area})</span><span>{formatBDT(Number(data.shipping_fee))}</span></div>
          <div className="flex justify-between border-t p-4 font-bold"><span>Total</span><span>{formatBDT(Number(data.total))}</span></div>
        </div>
        <div className="space-y-6">
          <ReturnRequestBox orderId={data.id} orderStatus={data.status} />
          <div className="rounded-xl border bg-card p-4 text-sm shadow-sm">
            <h2 className="mb-3 font-bold">Payment</h2>
            <p className="font-semibold">{PAYMENT_LABELS[data.payment_method] ?? data.payment_method}</p>
            {data.transaction_id && <p className="mt-1">Transaction ID: <span className="font-mono font-semibold">{data.transaction_id}</span></p>}
          </div>
          <div className="rounded-xl border bg-card p-4 text-sm shadow-sm">
            <h2 className="mb-3 font-bold">Shipping address</h2>
            <p className="font-semibold">{data.customer_name}</p>
            <p className="text-muted-foreground">{data.phone}</p>
            <p className="mt-2">{data.full_address}</p>
            <p>{data.city}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
