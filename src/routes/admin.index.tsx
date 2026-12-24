import { pageHead } from "@/lib/seo";
import { useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { AlertTriangle, Banknote, CalendarDays, CheckCircle2, ClipboardList, Clock, PackageX, Plus, Search, ShoppingBag, Ticket, TrendingDown, TrendingUp, UserPlus, Users } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "@/lib/supabase/client";
import { formatBDT } from "@/lib/catalog";
import { ORDER_STATUSES, orderLabel, statusStyles } from "@/lib/admin";
import { formatDate, formatDateTime } from "@/lib/dates";
import { LOW_STOCK_LIMIT, RANGE_KEYS, RANGE_LABELS, dailySeries, inPreviousRange, inRange, inventoryAlerts, periodSummary, plural, resolveRange, statusBreakdown, topProducts, trendPercent, type RangeKey } from "@/lib/dashboard";

const searchSchema = z.object({
  range: z.enum(RANGE_KEYS).optional().catch(undefined),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
});

export const Route = createFileRoute("/admin/")({ staticData: { sitemap: false }, validateSearch: searchSchema, head: () => pageHead({ path: "/admin", title: "Sales dashboard — Comfort Z Admin", description: "Manage sales dashboard for your Comfort Z store.", noindex: true }), component: Dashboard });

const card = "min-w-0 rounded-xl border border-border bg-card shadow-card";
/** Status colours for the donut; semantic tokens only. */
const STATUS_FILL: Record<string, string> = { pending: "var(--status-pending)", confirmed: "var(--status-confirmed)", shipped: "var(--status-shipped)", delivered: "var(--status-delivered)", cancelled: "var(--status-cancelled)", returned: "var(--status-returned)" };
/** One tinted surface per metric card (tokens in styles.css). */
const METRIC_TONE = {
  sales: { card: "bg-metric-sales border-metric-sales-border", icon: "bg-card text-metric-sales-fg", label: "text-metric-sales-fg" },
  orders: { card: "bg-metric-orders border-metric-orders-border", icon: "bg-card text-metric-orders-fg", label: "text-metric-orders-fg" },
  pending: { card: "bg-metric-pending border-metric-pending-border", icon: "bg-card text-metric-pending-fg", label: "text-metric-pending-fg" },
  delivered: { card: "bg-metric-delivered border-metric-delivered-border", icon: "bg-card text-metric-delivered-fg", label: "text-metric-delivered-fg" },
  customers: { card: "bg-metric-customers border-metric-customers-border", icon: "bg-card text-metric-customers-fg", label: "text-metric-customers-fg" },
  stock: { card: "bg-metric-stock border-metric-stock-border", icon: "bg-card text-metric-stock-fg", label: "text-metric-stock-fg" },
} as const;
const compactBDT = (v: number) => (v >= 1000 ? `৳${Math.round(v / 100) / 10}k` : `৳${v}`);

function Trend({ current, previous, show }: { current: number; previous: number; show: boolean }) {
  if (!show) return null;
  const value = trendPercent(current, previous);
  if (value === null) return null;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${up ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
    <Icon className="h-3.5 w-3.5" />{up ? "+" : ""}{value}% <span className="font-normal opacity-80">vs previous</span>
  </span>;
}

function Panel({ title, sub, children, className = "" }: { title: string; sub?: string; children: ReactNode; className?: string }) {
  return <section className={`${card} p-4 sm:p-5 ${className}`}>
    <h2 className="text-sm font-bold text-foreground sm:text-base">{title}</h2>
    {sub && <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>}
    <div className="mt-4">{children}</div>
  </section>;
}

function ChartState({ loading, error, empty, emptyText, children, height = "h-56 sm:h-64" }: { loading: boolean; error: boolean; empty: boolean; emptyText: string; children: ReactNode; height?: string }) {
  if (loading) return <div className={`${height} w-full animate-pulse rounded-lg bg-muted`} aria-label="Loading chart" />;
  if (error) return <div className={`${height} grid w-full place-items-center rounded-lg border border-dashed text-sm text-destructive`}>Couldn't load this chart.</div>;
  if (empty) return <div className={`${height} grid w-full place-items-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground`}>{emptyText}</div>;
  return <div className={`${height} w-full`}>{children}</div>;
}

function Dashboard() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const rangeKey: RangeKey = search.range ?? "7d";
  const range = resolveRange(rangeKey, new Date(), { from: search.from, to: search.to });
  const [customFrom, setCustomFrom] = useState(search.from ?? range.from);
  const [customTo, setCustomTo] = useState(search.to ?? range.to);
  const [orderStatus, setOrderStatus] = useState<string>("all");
  const [orderSearch, setOrderSearch] = useState("");
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: async () => {
      const [orders, products, customers, items] = await Promise.all([
        supabase.from("orders").select("id, order_number, customer_name, phone, total, status, is_test, created_at").is("deleted_at", null).order("created_at", { ascending: false }).limit(1000),
        supabase.from("products").select("id, name, stock, is_active, created_at").limit(2000),
        supabase.from("profiles").select("created_at", { count: "exact" }).order("created_at", { ascending: false }).limit(5000),
        supabase.from("order_items").select("order_id, product_id, product_name, quantity, unit_price").limit(5000),
      ]);
      if (orders.error) throw orders.error;
      return { orders: orders.data, products: products.data ?? [], customers: customers.data ?? [], customerCount: customers.count ?? customers.data?.length ?? 0, items: items.data ?? [] };
    },
  });

  const failed = !!error;
  const allOrders = data?.orders ?? [];
  const realOrders = allOrders.filter((x) => !x.is_test);
  const products = data?.products ?? [];
  const current = inRange(realOrders, range);
  const previous = inPreviousRange(realOrders, range);
  const now = periodSummary(current);
  const before = periodSummary(previous);
  const series = dailySeries(current, range);
  const statuses = statusBreakdown(current, ORDER_STATUSES);
  const top = topProducts(data?.items ?? [], current, 6);
  const stock = inventoryAlerts(products);
  const newAccounts = inRange(data?.customers ?? [], range).length;
  const hasPrev = previous.length > 0;
  const dots = (v: string) => (isLoading ? "…" : failed ? "—" : v);
  const period = RANGE_LABELS[rangeKey];
  const stats = [
    { label: "Total sales", tone: "sales" as const, value: dots(formatBDT(now.sales)), sub: `${period} · excludes cancelled, returned & test`, icon: Banknote, cur: now.sales, prev: before.sales },
    { label: "Total orders", tone: "orders" as const, value: dots(String(now.orders)), sub: `${period} · real orders placed`, icon: ShoppingBag, cur: now.orders, prev: before.orders },
    { label: "Pending orders", tone: "pending" as const, value: dots(String(now.pending)), sub: "Pending, confirmed or shipped", icon: Clock, cur: now.pending, prev: before.pending },
    { label: "Delivered orders", tone: "delivered" as const, value: dots(String(now.delivered)), sub: `${period} · completed`, icon: CheckCircle2, cur: now.delivered, prev: before.delivered },
    { label: "Customers", tone: "customers" as const, value: dots(String(now.customers)), sub: `Unique phone numbers · ${plural(newAccounts, "new account")}`, icon: Users, cur: now.customers, prev: before.customers },
    { label: "Low stock", tone: "stock" as const, value: dots(String(stock.out.length + stock.low.length)), sub: `${stock.out.length} sold out · ${LOW_STOCK_LIMIT} or fewer left`, icon: AlertTriangle, cur: 0, prev: 0, noTrend: true },
  ];
  const q = orderSearch.trim().toLowerCase();
  const filteredOrders = allOrders.filter((ord) => {
    if (orderStatus !== "all" && ord.status !== orderStatus) return false;
    if (!q) return true;
    return orderLabel(ord).toLowerCase().includes(q) || ord.customer_name.toLowerCase().includes(q) || ord.phone.toLowerCase().includes(q);
  });
  const activity = [
    ...current.slice(0, 8).map((o) => ({ at: o.created_at, kind: "order" as const, id: o.id, text: `${orderLabel(o)} from ${o.customer_name}`, meta: `${formatBDT(Number(o.total))} · ${o.status}`, status: o.status })),
    ...inRange(data?.customers ?? [], range).slice(0, 5).map((c, i) => ({ at: c.created_at, kind: "account" as const, id: `acc-${i}-${c.created_at}`, text: "New customer account created", meta: "", status: "" })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const actions = [
    { to: "/admin/products/new", label: "Add Product", icon: Plus },
    { to: "/admin/orders", label: "View All Orders", icon: ClipboardList },
    { to: "/admin/coupons", label: "Create Coupon", icon: Ticket },
  ] as const;
  const setRange = (key: RangeKey) => navigate({ to: ".", search: key === "custom" ? { range: key, from: customFrom, to: customTo } : { range: key }, replace: true });
  const applyCustom = (e: FormEvent) => { e.preventDefault(); navigate({ to: ".", search: { range: "custom", from: customFrom, to: customTo }, replace: true }); };
  const chartEmpty = !series.some((d) => d.orders > 0);

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <div className="grid gap-3 md:flex md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-bold tracking-tight text-foreground sm:text-2xl">Dashboard</h1>
          <p className="mt-1 break-words text-xs text-muted-foreground sm:text-sm">Business overview from your real orders. Test orders never count.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => (
            <Link key={a.to} to={a.to} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors first:border-primary first:bg-primary first:text-primary-foreground hover:border-primary-border hover:bg-tint hover:text-primary first:hover:bg-primary-hover first:hover:text-primary-foreground">
              <a.icon className="size-3.5" />{a.label}
            </Link>
          ))}
        </div>
      </div>

      <div className={`${card} flex flex-col gap-3 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between`}>
        <div className="no-scrollbar -mx-1 flex items-center gap-1 overflow-x-auto px-1" role="group" aria-label="Date range">
          {RANGE_KEYS.map((k) => (
            <button key={k} type="button" onClick={() => setRange(k)} aria-pressed={rangeKey === k}
              className={`min-h-9 shrink-0 rounded-lg px-3 text-xs font-semibold transition-colors sm:text-sm ${rangeKey === k ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-tint hover:text-primary"}`}>
              {RANGE_LABELS[k]}
            </button>
          ))}
        </div>
        {rangeKey === "custom" ? (
          <form onSubmit={applyCustom} className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5"><span className="text-muted-foreground">From</span><input type="date" value={customFrom} max={customTo} onChange={(e) => setCustomFrom(e.target.value)} className="h-9 rounded-lg border border-input bg-card px-2 text-foreground" /></label>
            <label className="flex items-center gap-1.5"><span className="text-muted-foreground">To</span><input type="date" value={customTo} min={customFrom} onChange={(e) => setCustomTo(e.target.value)} className="h-9 rounded-lg border border-input bg-card px-2 text-foreground" /></label>
            <button type="submit" className="h-9 rounded-lg bg-primary px-3 font-semibold text-primary-foreground hover:bg-primary-hover">Apply</button>
          </form>
        ) : null}
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><CalendarDays className="size-4 text-primary" />Showing <b className="text-foreground">{range.label}</b></p>
      </div>

      {failed && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">Couldn't load the dashboard. Please refresh the page.</p>}

      <div className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className={`min-w-0 rounded-xl border p-4 shadow-card transition-shadow hover:shadow-lift ${METRIC_TONE[s.tone].card}`}>
            <div className="flex items-center justify-between gap-2"><span className={`truncate text-xs font-semibold ${METRIC_TONE[s.tone].label}`}>{s.label}</span><span className={`grid size-8 shrink-0 place-items-center rounded-lg shadow-sm ${METRIC_TONE[s.tone].icon}`}><s.icon className="size-4" /></span></div>
            <p className="mt-2 break-words text-2xl font-bold tracking-tight text-foreground">{s.value}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-foreground/70">{s.sub}</p>
            {!isLoading && !failed && !s.noTrend && <div className="mt-2.5"><Trend current={s.cur} previous={s.prev} show={hasPrev} /></div>}
          </div>
        ))}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title="Sales overview" sub={`Daily sales in ৳ · ${range.label}`} className="lg:col-span-2">
          <ChartState loading={isLoading} error={failed} empty={chartEmpty} emptyText="No orders in this period yet.">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ left: 0, right: 8, top: 8 }}>
                <defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity={0.22} /><stop offset="100%" stopColor="var(--primary)" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={54} tickFormatter={compactBDT} />
                <Tooltip formatter={(v: number) => [formatBDT(v), "Sales"]} labelFormatter={(l: string) => `Date: ${l}`} contentStyle={{ borderRadius: 8, borderColor: "var(--border)", fontSize: 12 }} />
                <Area type="monotone" dataKey="revenue" name="Sales" stroke="var(--primary)" strokeWidth={2.25} fill="url(#salesFill)" dot={series.length <= 14 ? { r: 3, fill: "var(--primary)" } : false} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartState>
        </Panel>
        <Panel title="Order status" sub={`${plural(now.orders, "real order")} · ${range.label}`}>
          <ChartState loading={isLoading} error={failed} empty={!statuses.length} emptyText="No orders in this period yet." height="h-auto min-h-56">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statuses} dataKey="count" nameKey="status" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="var(--card)">
                    {statuses.map((s) => <Cell key={s.status} fill={STATUS_FILL[s.status] ?? "var(--primary)"} />)}
                  </Pie>
                  <Tooltip formatter={(v: number, n: string) => [plural(v, "order"), n]} contentStyle={{ borderRadius: 8, borderColor: "var(--border)", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              {statuses.map((s) => <li key={s.status} className="flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ background: STATUS_FILL[s.status] }} /><span className="capitalize text-muted-foreground">{s.status}</span><b className="ml-auto text-foreground">{s.count}</b></li>)}
            </ul>
          </ChartState>
        </Panel>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title="Orders overview" sub={`Real orders placed per day · ${range.label}`}>
          <ChartState loading={isLoading} error={failed} empty={chartEmpty} emptyText="No orders in this period yet.">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ left: -16, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={40} />
                <Tooltip formatter={(v: number) => [plural(v, "order"), "Orders"]} labelFormatter={(l: string) => `Date: ${l}`} cursor={{ fill: "var(--tint)" }} contentStyle={{ borderRadius: 8, borderColor: "var(--border)", fontSize: 12 }} />
                <Bar dataKey="orders" name="Orders" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </ChartState>
        </Panel>
        <Panel title="Top selling products" sub={`By number of orders · ${range.label}`}>
          {isLoading ? <div className="h-56 animate-pulse rounded-lg bg-muted" /> : failed ? <p className="text-sm text-destructive">Couldn't load products.</p> : !top.length ? <p className="grid h-56 place-items-center rounded-lg border border-dashed text-sm text-muted-foreground">No sales in this period yet.</p> : (
            <ol className="space-y-3">
              {top.map((t, i) => {
                const max = top[0]?.orders || 1;
                return <li key={t.name + i} className="text-sm">
                  <div className="flex items-baseline justify-between gap-3"><p className="min-w-0 truncate font-medium text-foreground"><span className="mr-1.5 text-xs text-muted-foreground">{i + 1}.</span>{t.name}</p><span className="shrink-0 text-xs font-semibold text-foreground">{formatBDT(t.revenue)}</span></div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-tint"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(6, (t.orders / max) * 100)}%` }} /></div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{plural(t.orders, "order")} · {t.units} sold</p>
                </li>;
              })}
            </ol>
          )}
        </Panel>
        <Panel title="Recent activity" sub={range.label}>
          {isLoading ? <div className="h-56 animate-pulse rounded-lg bg-muted" /> : failed ? <p className="text-sm text-destructive">Couldn't load activity.</p> : !activity.length ? <p className="grid h-56 place-items-center rounded-lg border border-dashed text-sm text-muted-foreground">Nothing happened in this period yet.</p> : (
            <ol className="relative space-y-3.5 border-l border-border pl-4">
              {activity.map((a) => (
                <li key={a.id} className="relative text-sm">
                  <span className={`absolute -left-[23px] top-0.5 grid size-3.5 place-items-center rounded-full ring-4 ring-card ${a.kind === "order" ? "bg-primary" : "bg-success"}`} />
                  {a.kind === "order"
                    ? <Link to="/admin/orders/$orderId" params={{ orderId: a.id }} className="font-medium text-foreground hover:text-primary">{a.text}</Link>
                    : <p className="flex items-center gap-1.5 font-medium text-foreground"><UserPlus className="size-3.5 text-success" />{a.text}</p>}
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{formatDateTime(a.at)}{a.meta && <> · <span className="capitalize">{a.meta}</span></>}</p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <StockCard title="Sold out" tone="destructive" icon={PackageX} empty="No active products are sold out." items={stock.out} loading={isLoading} />
        <StockCard title={`Low stock (${LOW_STOCK_LIMIT} or fewer left)`} tone="warning" icon={AlertTriangle} empty="All products have enough stock." items={stock.low} loading={isLoading} />
      </div>
      <div className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div><h2 className="font-bold text-foreground">Recent orders</h2><p className="text-xs text-muted-foreground">Latest orders across all dates</p></div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-1.5 focus-within:border-primary">
              <Search className="size-3.5 text-muted-foreground" />
              <input type="search" value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} placeholder="Filter orders…" aria-label="Filter recent orders" className="w-36 bg-transparent text-xs outline-none placeholder:text-muted-foreground sm:w-44" />
            </div>
            <Link to="/admin/orders" className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary-border hover:bg-tint">View all</Link>
          </div>
        </div>
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b bg-muted/60 px-4 py-2.5">
          {["all", ...ORDER_STATUSES].map((st) => (
            <button key={st} type="button" onClick={() => setOrderStatus(st)} aria-pressed={orderStatus === st}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors ${orderStatus === st ? "bg-primary text-primary-foreground" : "border border-border bg-card text-foreground hover:border-primary-border hover:text-primary"}`}>
              {st}
            </button>
          ))}
        </div>
        <OrdersTable orders={filteredOrders.slice(0, 8)} loading={isLoading} showPhone />
      </div>
    </div>
  );
}

function StockCard({ title, tone, icon: Icon, empty, items, loading }: { title: string; tone: "destructive" | "warning"; icon: typeof PackageX; empty: string; items: { id: string; name: string; stock: number }[]; loading: boolean }) {
  const toneCls = tone === "destructive" ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning";
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="flex items-center gap-3 border-b p-4">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${toneCls}`}><Icon className="h-4 w-4" /></span>
        <h2 className="min-w-0 flex-1 font-bold">{title}</h2>
        {!loading && <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${toneCls}`}>{items.length}</span>}
      </div>
      {loading ? <p className="p-4 text-sm text-muted-foreground">Loading…</p> : !items.length ? <p className="p-4 text-sm text-muted-foreground">{empty}</p> : (
        <ul className="max-h-64 divide-y overflow-y-auto">
          {items.slice(0, 20).map((p) => (
            <li key={p.id}><Link to="/admin/products/$id" params={{ id: p.id }} className="flex min-h-11 items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-muted/40">
              <span className="min-w-0 truncate font-medium">{p.name}</span>
              <span className={`shrink-0 font-semibold ${tone === "destructive" ? "text-destructive" : ""}`}>{p.stock <= 0 ? "Sold out" : `${p.stock} left`}</span>
            </Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TestBadge() {
  return <span className="rounded bg-warning/10 px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wide text-warning">Test</span>;
}

export function OrdersTable({ orders, loading, showPhone }: { orders: { id: string; order_number?: number | null; is_test?: boolean | null; customer_name: string; total: number; status: string; created_at: string; phone?: string }[]; loading?: boolean; showPhone?: boolean }) {
  if (loading) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
  if (!orders.length) return <p className="p-4 text-sm text-muted-foreground">No orders yet.</p>;
  return (
    <>
    <ul className="divide-y md:hidden">
      {orders.map((o) => (
        <li key={o.id}>
          <Link to="/admin/orders/$orderId" params={{ orderId: o.id }} className="block p-4 hover:bg-muted/40">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-mono text-xs font-semibold text-primary">{orderLabel(o)}{o.is_test && <TestBadge />}</p>
                <p className="mt-1 break-words font-medium text-foreground">{o.customer_name}</p>
                {showPhone && o.phone && <p className="text-sm text-muted-foreground">{o.phone}</p>}
              </div>
              <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[o.status] ?? ""}`}>{o.status}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold text-foreground">{formatBDT(Number(o.total))}</span>
              <span className="text-muted-foreground">{formatDate(o.created_at)}</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-sm">
        <thead className="bg-muted text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th>{showPhone && <th className="px-4 py-3">Phone</th>}<th className="px-4 py-3">Total</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Date</th></tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className="border-t hover:bg-muted/40">
              <td className="px-4 py-3 font-mono text-xs"><Link to="/admin/orders/$orderId" params={{ orderId: o.id }} className="font-semibold text-primary hover:text-primary-hover">{orderLabel(o)}</Link>{o.is_test && <> <TestBadge /></>}</td>
              <td className="px-4 py-3">{o.customer_name}</td>
              {showPhone && <td className="px-4 py-3">{o.phone}</td>}
              <td className="px-4 py-3 font-semibold">{formatBDT(Number(o.total))}</td>
              <td className="px-4 py-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[o.status] ?? ""}`}>{o.status}</span></td>
              <td className="px-4 py-3 text-muted-foreground">{formatDate(o.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
