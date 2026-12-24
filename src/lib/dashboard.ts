// Dashboard aggregations: test, cancelled and returned orders are excluded. Days follow Dhaka time.
import { countsAsSale } from "./order-rules";
import { dhakaDayKey, formatDayMonth } from "./dates";
export type DashOrder = { id: string; total: number | string; status: string; created_at: string; is_test?: boolean | null };
export type DashItem = { order_id: string; product_id: string | null; product_name: string; quantity: number; unit_price: number | string };


export function last7DaysRevenue(orders: DashOrder[], now = new Date()) {
  return lastNDaysRevenue(orders, 7, now);
}

export function lastNDaysRevenue(orders: DashOrder[], n: number, now = new Date()) {
  const days = Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getTime() - (n - 1 - i) * 86_400_000);
    return { key: dhakaDayKey(d), label: formatDayMonth(d), revenue: 0, orders: 0 };
  });
  for (const o of orders) {
    if (!countsAsSale(o)) continue;
    const day = days.find((x) => x.key === dhakaDayKey(o.created_at));
    if (day) { day.revenue += Number(o.total); day.orders += 1; }
  }
  return days.map(({ label, revenue, orders }) => ({ label, revenue, orders }));
}

export function topProducts(items: DashItem[], orders: DashOrder[], limit = 5) {
  const valid = new Set(orders.filter(countsAsSale).map((o) => o.id));
  const map = new Map<string, { name: string; orders: Set<string>; units: number; revenue: number }>();
  for (const it of items) {
    if (!valid.has(it.order_id)) continue;
    const k = it.product_id ?? `name:${it.product_name}`;
    const row = map.get(k) ?? { name: it.product_name, orders: new Set(), units: 0, revenue: 0 };
    row.orders.add(it.order_id);
    row.units += it.quantity;
    row.revenue += it.quantity * Number(it.unit_price);
    map.set(k, row);
  }
  return [...map.values()]
    .map((r) => ({ name: r.name, orders: r.orders.size, units: r.units, revenue: r.revenue }))
    .sort((a, b) => b.orders - a.orders || b.units - a.units)
    .slice(0, limit);
}

const DAY = 86_400_000;

/** Percent change from the previous period; null when there is nothing to compare with. */
export function trendPercent(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Split dated rows into the last `days` days and the `days` before that. */
export function periodSplit<T extends { created_at: string }>(rows: T[], now = new Date(), days = 30) {
  const end = now.getTime();
  const start = end - days * DAY;
  const prevStart = start - days * DAY;
  const current: T[] = [];
  const previous: T[] = [];
  for (const r of rows) {
    const t = new Date(r.created_at).getTime();
    if (t > start && t <= end) current.push(r);
    else if (t > prevStart && t <= start) previous.push(r);
  }
  return { current, previous };
}

export function salesOf(orders: DashOrder[]) {
  return orders.reduce((s, o) => (countsAsSale(o) ? s + Number(o.total) : s), 0);
}

export const LOW_STOCK_LIMIT = 5;
export type StockItem = { id: string; name: string; stock: number; is_active: boolean };
/** Active products that are sold out or at/below the low-stock limit, emptiest first. */
export function inventoryAlerts(products: StockItem[], limit = LOW_STOCK_LIMIT) {
  const active = products.filter((p) => p.is_active);
  const out = active.filter((p) => p.stock <= 0);
  const low = active.filter((p) => p.stock > 0 && p.stock <= limit).sort((a, b) => a.stock - b.stock);
  return { out, low };
}

/** "1 order" / "2 orders". */
export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Real numbers for a KPI card: last 30 days, the 30 days before, and the % change (null when nothing to compare). */
export function kpiCompare(current: number, previous: number) {
  return { current, previous, percent: trendPercent(current, previous) };
}

// ---- Date-range analytics (Dhaka calendar days). Every number comes from real order rows. ----
export const RANGE_KEYS = ["today", "7d", "30d", "month", "custom"] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];
export const RANGE_LABELS: Record<RangeKey, string> = { today: "Today", "7d": "Last 7 days", "30d": "Last 30 days", month: "This month", custom: "Custom" };
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
/** Longest custom range, so one chart stays readable. */
export const MAX_RANGE_DAYS = 366;

const dhakaMidnight = (key: string) => new Date(`${key}T00:00:00+06:00`);
const shiftKey = (key: string, n: number) => dhakaDayKey(new Date(dhakaMidnight(key).getTime() + n * DAY));
const validKey = (v: string | undefined): v is string => !!v && DAY_KEY.test(v) && !Number.isNaN(dhakaMidnight(v).getTime());

export type DashRange = { key: RangeKey; from: string; to: string; start: number; end: number; prevStart: number; days: string[]; label: string };

/** Turn a preset (or a custom from/to pair of yyyy-mm-dd days) into Dhaka-time bounds; end is exclusive. */
export function resolveRange(key: RangeKey, now = new Date(), custom?: { from?: string | undefined; to?: string | undefined }): DashRange {
  const today = dhakaDayKey(now);
  let from = today;
  let to = today;
  if (key === "7d") from = shiftKey(today, -6);
  else if (key === "30d") from = shiftKey(today, -29);
  else if (key === "month") from = `${today.slice(0, 8)}01`;
  else if (key === "custom" && validKey(custom?.from) && validKey(custom?.to)) {
    [from, to] = custom.from <= custom.to ? [custom.from, custom.to] : [custom.to, custom.from];
    if (to > today) to = today;
    if (from > to) from = to;
    const span = Math.round((dhakaMidnight(to).getTime() - dhakaMidnight(from).getTime()) / DAY) + 1;
    if (span > MAX_RANGE_DAYS) from = shiftKey(to, -(MAX_RANGE_DAYS - 1));
  }
  const days: string[] = [];
  for (let k = from; k <= to; k = shiftKey(k, 1)) days.push(k);
  const start = dhakaMidnight(from).getTime();
  const end = dhakaMidnight(shiftKey(to, 1)).getTime();
  const label = from === to ? formatDayKey(from) : `${formatDayKey(from)} – ${formatDayKey(to)}`;
  return { key, from, to, start, end, prevStart: start - days.length * DAY, days, label };
}

/** "2026-11-14" → "14/11/2026" */
export function formatDayKey(key: string) {
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
}

const inWindow = (iso: string, start: number, end: number) => { const t = new Date(iso).getTime(); return t >= start && t < end; };
export function inRange<T extends { created_at: string }>(rows: T[], r: Pick<DashRange, "start" | "end">) {
  return rows.filter((x) => inWindow(x.created_at, r.start, r.end));
}
export function inPreviousRange<T extends { created_at: string }>(rows: T[], r: Pick<DashRange, "start" | "prevStart">) {
  return rows.filter((x) => inWindow(x.created_at, r.prevStart, r.start));
}

/** One point per day: sales (orders that count as a sale) and real orders placed (any status, test excluded). */
export function dailySeries(orders: DashOrder[], r: DashRange) {
  const map = new Map(r.days.map((k) => [k, { key: k, label: formatDayKey(k).slice(0, 5), revenue: 0, orders: 0 }]));
  for (const o of orders) {
    if (o.is_test) continue;
    const day = map.get(dhakaDayKey(o.created_at));
    if (!day) continue;
    day.orders += 1;
    if (countsAsSale(o)) day.revenue += Number(o.total);
  }
  return [...map.values()];
}

/** How many real orders sit in each status, only statuses that have orders. */
export function statusBreakdown(orders: DashOrder[], statuses: readonly string[]) {
  const real = orders.filter((o) => !o.is_test);
  return statuses.map((status) => ({ status, count: real.filter((o) => o.status === status).length })).filter((s) => s.count > 0);
}

/** Headline numbers for a set of orders already limited to a period. */
export function periodSummary(orders: (DashOrder & { phone?: string | null })[]) {
  const real = orders.filter((o) => !o.is_test);
  const sales = real.filter(countsAsSale);
  return {
    sales: sales.reduce((s, o) => s + Number(o.total), 0),
    orders: real.length,
    pending: real.filter((o) => o.status === "pending" || o.status === "confirmed" || o.status === "shipped").length,
    delivered: real.filter((o) => o.status === "delivered").length,
    customers: new Set(real.map((o) => o.phone).filter(Boolean)).size,
  };
}
