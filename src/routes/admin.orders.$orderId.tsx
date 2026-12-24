import { pageHead } from "@/lib/seo";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { supabase } from "@/lib/supabase/client";
import { formatBDT } from "@/lib/catalog";
import { AREA_LABELS, PAYMENT_LABELS } from "@/lib/shipping";
import { ORDER_STATUSES, isOrderStatus, orderLabel, statusStyles } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { Switch } from "@/components/ui/switch";
import { TestBadge } from "./admin.index";

export const Route = createFileRoute("/admin/orders/$orderId")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/orders/$orderId", title: "Order management — Comfort Z Admin", description: "Manage order management for your Comfort Z store.", noindex: true }), component: OrderDetail });

function OrderDetail() {
  const { orderId } = Route.useParams();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "order", orderId],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*, order_items(id, product_name, unit_price, quantity)").eq("id", orderId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [status, setStatus] = useState("pending");
  useEffect(() => { if (data) setStatus(data.status); }, [data]);

  const save = useMutation({
    mutationFn: async (next: string) => {
      if (!isOrderStatus(next)) throw new Error("Invalid status");
      const { error } = await supabase.from("orders").update({ status: next }).eq("id", orderId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });
  const setTest = useMutation({
    mutationFn: async (next: boolean) => {
      const { error } = await supabase.from("orders").update({ is_test: next }).eq("id", orderId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin"] }),
  });

  const navigate = useNavigate();
  const moveToBin = useMutation({
    mutationFn: async (toBin: boolean) => {
      const { error } = await supabase.from("orders").update({ deleted_at: toBin ? new Date().toISOString() : null }).eq("id", orderId);
      if (error) throw error;
      return toBin;
    },
    onSuccess: (toBin) => { toast.success(toBin ? "Order moved to the recycle bin." : "Order restored."); void qc.invalidateQueries({ queryKey: ["admin"] }); },
    onError: () => toast.error("Couldn't change this order. Please try again."),
  });
  const purge = useMutation({
    mutationFn: async () => {
      const { data: gone, error } = await supabase.from("orders").delete().eq("id", orderId).not("deleted_at", "is", null).select("id");
      if (error) throw error;
      if (!gone?.length) throw new Error("not deleted");
    },
    onSuccess: async () => { toast.success("Order permanently deleted."); qc.removeQueries({ queryKey: ["admin", "order", orderId] }); void qc.invalidateQueries({ queryKey: ["admin"] }); await navigate({ to: "/admin/orders/recycle-bin" }); },
    onError: () => toast.error("Couldn't delete this order. Please try again."),
  });

  if (isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (error || !data) return <p className="text-destructive">Order not found.</p>;

  return (
    <div className="space-y-6">
      <Link to="/admin/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />All orders</Link>
      {data.deleted_at && (
        <div role="status" className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p><span className="font-bold text-destructive">In the recycle bin</span> since {formatDateTime(data.deleted_at)}. It's hidden from orders, the dashboard and the customer's account.</p>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" onClick={() => moveToBin.mutate(false)} disabled={moveToBin.isPending} className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 font-semibold hover:bg-muted disabled:opacity-60"><RotateCcw className="size-4" />Restore</button>
            <ConfirmButton title={`Permanently delete ${orderLabel(data)}?`} description="This removes the order, its items and any return request for good. It can't be undone." confirmLabel="Delete forever" onConfirm={() => purge.mutate()} disabled={purge.isPending}
              className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-4 py-2 font-semibold text-destructive-foreground disabled:opacity-60"><Trash2 className="size-4" />Delete forever</ConfirmButton>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="flex items-center gap-2 text-2xl font-extrabold text-brand-deep">Order {orderLabel(data)}{data.is_test && <TestBadge />}</h1><p className="font-mono text-xs text-muted-foreground">ID {data.id}</p><p className="text-sm text-muted-foreground">{formatDateTime(data.created_at)} · {PAYMENT_LABELS[data.payment_method] ?? data.payment_method}</p></div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${statusStyles[data.status] ?? ""}`}>{data.status}</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border bg-card shadow-sm lg:col-span-2">
          <h2 className="border-b p-4 font-bold">Items</h2>
          <ul className="divide-y">
            {data.order_items.map((i) => (
              <li key={i.id} className="flex justify-between p-4 text-sm"><span>{i.product_name} <span className="text-muted-foreground">× {i.quantity}</span></span><span className="font-semibold">{formatBDT(Number(i.unit_price) * i.quantity)}</span></li>
            ))}
          </ul>
          <div className="flex justify-between border-t p-4 text-sm"><span>Delivery ({AREA_LABELS[data.delivery_area] ?? data.delivery_area})</span><span>{formatBDT(Number(data.shipping_fee))}</span></div>{Number(data.discount) > 0 && <div className="flex justify-between border-t p-4 text-sm"><span>Coupon ({data.coupon_code})</span><span>−{formatBDT(Number(data.discount))}</span></div>}
          <div className="flex justify-between border-t p-4 font-bold"><span>Total</span><span>{formatBDT(Number(data.total))}</span></div>
        </div>
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-4 text-sm shadow-sm">
            <h2 className="mb-3 font-bold">Payment</h2>
            <p className="font-semibold">{PAYMENT_LABELS[data.payment_method] ?? data.payment_method}</p>
            {data.transaction_id ? <p className="mt-1">Transaction ID: <span className="font-mono font-semibold">{data.transaction_id}</span></p> : <p className="mt-1 text-muted-foreground">No transaction ID</p>}
          </div>
          <div className="rounded-xl border bg-card p-4 text-sm shadow-sm">
            <h2 className="mb-3 font-bold">Customer</h2>
            <p className="font-semibold">{data.customer_name}</p>
            <p className="text-muted-foreground">{data.phone}</p>
            <p className="mt-2">{data.full_address}</p>
            <p>{data.city}</p>
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <label className="flex items-start justify-between gap-3">
              <span><span className="block font-bold">Mark as test order</span><span className="block text-xs text-muted-foreground">Test orders are left out of dashboard sales, charts, best sellers and customer counts.</span></span>
              <Switch checked={data.is_test} disabled={setTest.isPending} onCheckedChange={(v) => setTest.mutate(v)} aria-label="Mark as test order" />
            </label>
            {setTest.isError && <p className="mt-2 text-sm text-destructive">Couldn't change this setting.</p>}
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <h2 className="mb-3 font-bold">Update status</h2>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm capitalize">
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button onClick={() => save.mutate(status)} disabled={save.isPending || status === data.status} className="mt-3 w-full rounded-full bg-gradient-brand px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {save.isPending ? "Saving…" : "Save status"}
            </button>
            {save.isError && <p className="mt-2 text-sm text-destructive">Couldn't update the status.</p>}
            {save.isSuccess && <p className="mt-2 text-sm text-muted-foreground">Status updated.</p>}
          </div>
          {!data.deleted_at && (
            <div className="rounded-xl border bg-card p-4 text-sm shadow-sm">
              <h2 className="font-bold">Remove order</h2>
              <p className="mt-1 text-xs text-muted-foreground">Moves it to the recycle bin. You can restore it from there, or delete it forever.</p>
              <ConfirmButton title={`Move ${orderLabel(data)} to the recycle bin?`} description="It will be hidden from orders, the dashboard and the customer's account until you restore it." confirmLabel="Move to recycle bin" onConfirm={() => moveToBin.mutate(true)} disabled={moveToBin.isPending}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-destructive/40 px-4 py-2 font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-60"><Trash2 className="size-4" />Move to recycle bin</ConfirmButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
