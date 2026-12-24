import { pageHead } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { orderLabel } from "@/lib/admin";
import { formatDate } from "@/lib/dates";
import { RETURN_STATUSES, returnStatusStyles } from "@/lib/returns";

export const Route = createFileRoute("/admin/returns")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/returns", title: "Return requests — Comfort Z Admin", description: "Manage return requests for your Comfort Z store.", noindex: true }), component: ReturnsAdmin });

function ReturnsAdmin() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "returns"], queryFn: async () => {
    const { data, error } = await supabase.from("return_requests").select("*, orders!inner(order_number, customer_name, phone, total)").is("orders.deleted_at", null).order("created_at", { ascending: false }).limit(500);
    if (error) throw error; return data;
  } });
  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => { const { error } = await supabase.from("return_requests").update({ status }).eq("id", id); if (error) throw error; },
    onSuccess: () => { toast.success("Status updated"); qc.invalidateQueries({ queryKey: ["admin", "returns"] }); },
    onError: () => toast.error("Couldn't update the status."),
  });
  const pending = q.data?.filter((r) => r.status === "pending").length ?? 0;
  return <div className="space-y-6">
    <div><h1 className="text-2xl font-extrabold text-brand-deep">Returns</h1><p className="text-sm text-muted-foreground">{pending ? `${pending} waiting for your decision.` : "Return and refund requests from customers appear here."}</p></div>
    {q.isLoading ? <p className="text-muted-foreground">Loading…</p> : q.isError ? <p className="text-destructive">Requests couldn't load.</p> : !q.data?.length ? <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">No return requests yet.</p> :
    <ul className="space-y-3">{q.data.map((r) => <li key={r.id} className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Link to="/admin/orders/$orderId" params={{ orderId: r.order_id }} className="font-semibold text-brand-deep underline">Order {orderLabel({ id: r.order_id, order_number: r.orders?.order_number })}</Link>
        {r.orders && <span className="text-sm text-muted-foreground">{r.orders.customer_name} · {r.orders.phone}</span>}
        <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${returnStatusStyles[r.status] ?? ""}`}>{r.status}</span></div>
      <p className="mt-2 whitespace-pre-line break-words text-sm">{r.reason}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span className="text-xs text-muted-foreground">{formatDate(r.created_at)}</span>
        <label className="ml-auto flex items-center gap-2">Status
          <select value={r.status} disabled={setStatus.isPending} onChange={(e) => setStatus.mutate({ id: r.id, status: e.target.value })} className="min-h-10 rounded-lg border border-input bg-background px-2 capitalize">
            {RETURN_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select></label></div>
    </li>)}</ul>}
  </div>;
}
