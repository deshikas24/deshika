import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Package, Search, ShoppingBag, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { formatBDT } from "@/lib/catalog";
import { orderLabel, statusStyles } from "@/lib/admin";

/** Fast global search across orders (ID, customer, phone) and products in the admin top bar. */
export function AdminGlobalSearch() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const q = text.trim().toLowerCase();

  const { data } = useQuery({
    queryKey: ["admin", "global-search"],
    enabled: open || q.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const [orders, products] = await Promise.all([
        supabase.from("orders").select("id, order_number, customer_name, phone, total, status").is("deleted_at", null).order("created_at", { ascending: false }).limit(200),
        supabase.from("products").select("id, name, price, stock, is_active").order("created_at", { ascending: false }).limit(300),
      ]);
      return { orders: orders.data ?? [], products: products.data ?? [] };
    },
  });

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const matches = useMemo(() => {
    if (!q || !data) return { orders: [], products: [] };
    return {
      orders: data.orders.filter((o) =>
        orderLabel(o).toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
      ).slice(0, 5),
      products: data.products.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 5),
    };
  }, [q, data]);

  const hasAny = matches.orders.length > 0 || matches.products.length > 0;
  const close = () => { setOpen(false); setText(""); };

  return (
    <div ref={box} className="relative flex-1 max-w-md">
      <div className="flex items-center gap-2 rounded-full border border-border bg-background/70 pl-3.5 pr-1.5 transition-all focus-within:border-royal focus-within:bg-card focus-within:ring-2 focus-within:ring-royal/25">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="search"
          value={text}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setText(e.target.value); setOpen(true); }}
          onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
          placeholder="Search orders, customers, phone, or products…"
          aria-label="Global admin search"
          className="h-9 w-full min-w-0 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground sm:text-sm [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <button type="button" aria-label="Clear search" onClick={() => setText("")} className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted">
            <X className="size-3.5" />
          </button>
        )}
      </div>
      {open && q.length >= 1 && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border bg-card p-2 text-foreground shadow-lift">
          {!data ? <p className="p-3 text-xs text-muted-foreground">Searching…</p> : !hasAny ? (
            <p className="p-3 text-xs text-muted-foreground">No orders or products match “{text.trim()}”.</p>
          ) : (
            <div className="space-y-2">
              {matches.orders.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Orders</p>
                  <ul>
                    {matches.orders.map((o) => (
                      <li key={o.id}>
                        <Link to="/admin/orders/$orderId" params={{ orderId: o.id }} onClick={close} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs hover:bg-tint">
                          <ShoppingBag className="size-4 shrink-0 text-royal" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-bold text-foreground">{orderLabel(o)} · {o.customer_name}</p>
                            <p className="truncate text-[11px] text-muted-foreground">{o.phone} · {formatBDT(Number(o.total))}</p>
                          </div>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${statusStyles[o.status] ?? ""}`}>{o.status}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {matches.products.length > 0 && (
                <div>
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Products</p>
                  <ul>
                    {matches.products.map((p) => (
                      <li key={p.id}>
                        <Link to="/admin/products/$id" params={{ id: p.id }} onClick={close} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs hover:bg-tint">
                          <Package className="size-4 shrink-0 text-royal" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-bold text-foreground">{p.name}</p>
                            <p className="text-[11px] text-muted-foreground">{formatBDT(Number(p.price))} · Stock: {p.stock}</p>
                          </div>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.stock <= 0 ? "bg-destructive/10 text-destructive" : "bg-tint text-primary"}`}>
                            {p.stock <= 0 ? "Sold out" : p.is_active ? "Active" : "Draft"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}