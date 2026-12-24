import { describe, expect, it } from "vitest";
import { last7DaysRevenue, topProducts } from "@/lib/dashboard";

const now = new Date(2026, 10, 1, 12);
const orders = [
  { id: "a", total: 500, status: "delivered", created_at: new Date(2026, 10, 1, 9).toISOString() },
  { id: "b", total: 300, status: "cancelled", created_at: new Date(2026, 10, 1, 9).toISOString() },
  { id: "c", total: 200, status: "pending", created_at: new Date(2026, 9, 20).toISOString() },
];

describe("dashboard", () => {
  it("revenue covers 7 days, excludes cancelled and older orders", () => {
    const r = last7DaysRevenue(orders, now);
    expect(r).toHaveLength(7);
    expect(r[6]?.revenue).toBe(500);
    expect(r.reduce((s, d) => s + d.revenue, 0)).toBe(500);
  });
  it("top products rank by order count and skip cancelled", () => {
    const items = [
      { order_id: "a", product_id: "p1", product_name: "One", quantity: 1, unit_price: 100 },
      { order_id: "c", product_id: "p1", product_name: "One", quantity: 1, unit_price: 100 },
      { order_id: "a", product_id: "p2", product_name: "Two", quantity: 5, unit_price: 10 },
      { order_id: "b", product_id: "p2", product_name: "Two", quantity: 9, unit_price: 10 },
    ];
    const t = topProducts(items, orders);
    expect(t[0]).toMatchObject({ name: "One", orders: 2 });
    expect(t[1]).toMatchObject({ name: "Two", orders: 1, units: 5 });
  });
});

import { inventoryAlerts, periodSplit, salesOf, trendPercent } from "@/lib/dashboard";

describe("dashboard trends and stock alerts", () => {
  it("trend percent compares with the previous period", () => {
    expect(trendPercent(150, 100)).toBe(50);
    expect(trendPercent(50, 100)).toBe(-50);
    expect(trendPercent(5, 0)).toBeNull();
    expect(trendPercent(0, 0)).toBe(0);
  });
  it("splits rows into last 30 days and the 30 before", () => {
    const n = new Date(2026, 10, 30, 12);
    const at = (m: number, d: number) => ({ created_at: new Date(2026, m, d, 12).toISOString() });
    // Nov 29 and Nov 5 are in the last 30 days, Oct 15 in the 30 before, Sep 1 in neither.
    const { current, previous } = periodSplit([at(10, 29), at(10, 5), at(9, 15), at(8, 1)], n);
    expect(current).toHaveLength(2);
    expect(previous).toHaveLength(1);
  });
  it("sales skip cancelled orders", () => {
    expect(salesOf(orders)).toBe(700);
  });
  it("stock alerts: sold out vs 5 or fewer left, inactive ignored", () => {
    const r = inventoryAlerts([
      { id: "1", name: "A", stock: 0, is_active: true },
      { id: "2", name: "B", stock: 5, is_active: true },
      { id: "3", name: "C", stock: 6, is_active: true },
      { id: "4", name: "D", stock: 0, is_active: false },
      { id: "5", name: "E", stock: 2, is_active: true },
    ]);
    expect(r.out.map((p) => p.name)).toEqual(["A"]);
    expect(r.low.map((p) => p.name)).toEqual(["E", "B"]);
  });
});

import { dailySeries, inPreviousRange, inRange, periodSummary, resolveRange, statusBreakdown } from "@/lib/dashboard";

describe("dashboard date filters", () => {
  // 29/11/2026 10:00 in Dhaka
  const now = new Date("2026-11-29T04:00:00Z");
  it("presets cover the right Dhaka days", () => {
    expect(resolveRange("today", now).days).toEqual(["2026-11-29"]);
    expect(resolveRange("7d", now).days).toHaveLength(7);
    expect(resolveRange("7d", now).from).toBe("2026-11-23");
    expect(resolveRange("30d", now).days).toHaveLength(30);
    expect(resolveRange("month", now).from).toBe("2026-11-01");
    expect(resolveRange("month", now).days).toHaveLength(29);
  });
  it("custom range swaps reversed dates, stops at today and ignores bad input", () => {
    const r = resolveRange("custom", now, { from: "2026-11-10", to: "2026-11-05" });
    expect([r.from, r.to]).toEqual(["2026-11-05", "2026-11-10"]);
    expect(resolveRange("custom", now, { from: "2026-11-20", to: "2027-01-01" }).to).toBe("2026-11-29");
    expect(resolveRange("custom", now, { from: "bad", to: "2026-11-01" }).days).toEqual(["2026-11-29"]);
  });
  it("a Dhaka late-night order belongs to its Dhaka day", () => {
    const r = resolveRange("today", now);
    const lateYesterday = { id: "x", total: 100, status: "pending", created_at: "2026-11-28T17:59:00Z" }; // 23:59 on 28/11 Dhaka
    const earlyToday = { id: "y", total: 100, status: "pending", created_at: "2026-11-28T18:01:00Z" }; // 00:01 on 29/11 Dhaka
    expect(inRange([lateYesterday, earlyToday], r).map((o) => o.id)).toEqual(["y"]);
    expect(inPreviousRange([lateYesterday, earlyToday], r).map((o) => o.id)).toEqual(["x"]);
  });
  it("daily series counts real orders and only sale revenue; test orders are ignored", () => {
    const r = resolveRange("today", now);
    const day = "2026-11-29T05:00:00Z";
    const s = dailySeries([
      { id: "a", total: 500, status: "delivered", created_at: day },
      { id: "b", total: 300, status: "cancelled", created_at: day },
      { id: "c", total: 900, status: "pending", created_at: day, is_test: true },
    ], r);
    expect(s).toEqual([{ key: "2026-11-29", label: "29/11", revenue: 500, orders: 2 }]);
  });
  it("summary and status breakdown exclude test orders", () => {
    const rows = [
      { id: "a", total: 500, status: "delivered", created_at: "x", phone: "017" },
      { id: "b", total: 200, status: "pending", created_at: "x", phone: "017" },
      { id: "c", total: 300, status: "returned", created_at: "x", phone: "018" },
      { id: "d", total: 999, status: "pending", created_at: "x", phone: "019", is_test: true },
    ];
    expect(periodSummary(rows)).toEqual({ sales: 700, orders: 3, pending: 1, delivered: 1, customers: 2 });
    expect(statusBreakdown(rows, ["pending", "delivered", "cancelled", "returned"])).toEqual([
      { status: "pending", count: 1 }, { status: "delivered", count: 1 }, { status: "returned", count: 1 },
    ]);
  });
});
