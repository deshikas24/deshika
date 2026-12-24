import { pageHead } from "@/lib/seo";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { ORDER_STATUSES, filterOrdersByKind, orderLabel, type OrderKind } from "@/lib/admin";
import { OrdersTable } from "./admin.index";

export const Route = createFileRoute("/admin/orders/")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/orders", title: "Orders — Comfort Z Admin", description: "Manage orders for your Comfort Z store.", noindex: true }), component: OrdersPage });

const KINDS: { id: OrderKind; label: string }[] = [{ id: "all", label: "All" }, { id: "real", label: "Real" }, { id: "test", label: "Test" }];
const chip = (on: boolean) => `inline-flex min-h-9 items-center rounded-full px-3 text-sm font-semibold ${on ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground/80 hover:bg-muted hover:text-foreground"}`;

function OrdersPage() {
  const [kind, setKind] = useState<OrderKind>("all");
  const [status, setStatus] = useState<string>("all");
  const [query, setQuery] = useState("");
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("id, order_number, customer_name, phone, total, status, is_test, created_at").is("deleted_at", null).order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return data;
    },
  });
  const all = data ?? [];
  const q = query.trim().toLowerCase();
  const shown = filterOrdersByKind(all, kind).filter((o) => {
    if (status !== "all" && o.status !== status) return false;
    if (!q) return true;
    return orderLabel(o).toLowerCase().includes(q) || o.customer_name.toLowerCase().includes(q) || o.phone.toLowerCase().includes(q);
  });
  const count = (k: OrderKind) => filterOrdersByKind(all, k).length;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-black text-foreground">Orders</h1><p className="text-sm text-muted-foreground">Click an order to inspect details, update status, or mark as test.</p></div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <Link to="/admin/orders/recycle-bin" className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-sm font-semibold text-foreground/80 shadow-sm hover:border-royal hover:text-royal"><Trash2 className="size-4" />Recycle bin</Link>
        <div className="flex w-full items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 shadow-sm sm:w-72">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search order #, customer, phone…" aria-label="Search orders" className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground sm:text-sm" />
        </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap rounded-full border bg-card p-1 shadow-sm" role="group" aria-label="Order type">
          {KINDS.map((k) => <button key={k.id} type="button" onClick={() => setKind(k.id)} aria-pressed={kind === k.id} className={chip(kind === k.id)}>{k.label}{!isLoading && <span className="ml-1.5 text-xs opacity-75">{count(k.id)}</span>}</button>)}
          <Link to="/admin/abandoned-carts" className={chip(false)}>Incomplete</Link>
        </div>
      </div>
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Order status">
        {["all", ...ORDER_STATUSES].map((s) => (
          <button key={s} type="button" onClick={() => setStatus(s)} aria-pressed={status === s}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition-colors ${status === s ? "bg-primary text-primary-foreground shadow-sm" : "border border-border bg-card text-foreground hover:border-royal hover:text-royal"}`}>
            {s === "all" ? "All statuses" : s}
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        {error ? <p className="p-4 text-destructive">Couldn't load orders.</p> : <OrdersTable orders={shown} loading={isLoading} showPhone />}
      </div>
    </div>
  );
}
