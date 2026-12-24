import { pageHead } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { formatBDT } from "@/lib/catalog";
import { orderLabel, statusStyles } from "@/lib/admin";
import { formatDate, formatDateTime } from "@/lib/dates";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { TestBadge } from "./admin.index";

export const Route = createFileRoute("/admin/orders/recycle-bin")({
  staticData: { sitemap: false },
  head: () => pageHead({ path: "/admin/orders/recycle-bin", title: "Recycle bin — Comfort Z Admin", description: "Restore or permanently delete removed orders.", noindex: true }),
  component: RecycleBinPage,
});

const BIN_KEY = ["admin", "orders", "recycle-bin"] as const;

function RecycleBinPage() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: BIN_KEY,
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("id, order_number, customer_name, phone, total, status, is_test, created_at, deleted_at").not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return data;
    },
  });
  const orders = data ?? [];
  const done = () => void qc.invalidateQueries({ queryKey: ["admin"] });

  const restore = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("orders").update({ deleted_at: null }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Order restored."); done(); },
    onError: () => toast.error("Couldn't restore this order. Please try again."),
  });
  const purge = useMutation({
    mutationFn: async (ids: string[]) => {
      const { data: gone, error } = await supabase.from("orders").delete().in("id", ids).not("deleted_at", "is", null).select("id");
      if (error) throw error;
      return gone?.length ?? 0;
    },
    onSuccess: (n) => { toast.success(n === 1 ? "Order permanently deleted." : `${n} orders permanently deleted.`); done(); },
    onError: () => toast.error("Couldn't delete. Please try again."),
  });
  const busy = restore.isPending || purge.isPending;

  return (
    <div className="space-y-5">
      <Link to="/admin/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All orders</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-foreground">Recycle bin</h1>
          <p className="text-sm text-muted-foreground">Removed orders stay here until you restore them or delete them forever. They don't count in your dashboard.</p>
        </div>
        {orders.length > 0 && (
          <ConfirmButton title={`Permanently delete all ${orders.length} orders in the bin?`} description="Their items and return requests are removed too. This can't be undone." confirmLabel="Empty recycle bin" onConfirm={() => purge.mutate(orders.map((o) => o.id))} disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground disabled:opacity-60"><Trash2 className="size-4" />Empty recycle bin</ConfirmButton>
        )}
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        {error ? <p className="p-4 text-destructive">Couldn't load the recycle bin.</p>
          : isLoading ? <p className="p-4 text-sm text-muted-foreground">Loading…</p>
          : !orders.length ? <p className="p-6 text-center text-sm text-muted-foreground">The recycle bin is empty.</p>
          : (
            <ul className="divide-y">
              {orders.map((o) => (
                <li key={o.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <Link to="/admin/orders/$orderId" params={{ orderId: o.id }} className="font-mono text-sm font-semibold text-primary hover:underline">{orderLabel(o)}</Link>
                      {o.is_test && <TestBadge />}
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${statusStyles[o.status] ?? ""}`}>{o.status}</span>
                    </p>
                    <p className="mt-1 truncate text-sm font-medium">{o.customer_name} <span className="text-muted-foreground">· {o.phone} · {formatBDT(Number(o.total))}</span></p>
                    <p className="text-xs text-muted-foreground">Placed {formatDate(o.created_at)} · Removed {o.deleted_at ? formatDateTime(o.deleted_at) : ""}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button type="button" onClick={() => restore.mutate(o.id)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold hover:bg-muted disabled:opacity-60"><RotateCcw className="size-4" />Restore</button>
                    <ConfirmButton title={`Permanently delete ${orderLabel(o)}?`} description="This removes the order, its items and any return request for good. It can't be undone." confirmLabel="Delete forever" onConfirm={() => purge.mutate([o.id])} disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 px-3.5 py-1.5 text-sm font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-60"><Trash2 className="size-4" />Delete forever</ConfirmButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}
