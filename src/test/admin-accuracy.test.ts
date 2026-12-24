import { describe, it, expect } from "vitest";
import { countsAsSale, deliveredSales, filterOrdersByKind, isOrderStatus, orderLabel, pendingSales, totalSales, uniqueCustomers } from "@/lib/order-rules";
import { lastNDaysRevenue, topProducts } from "@/lib/dashboard";
import { dhakaDayKey, formatDate, formatDateTime } from "@/lib/dates";

const orders = [
  { id: "a", total: 1000, status: "delivered", is_test: false, phone: "01711111111", created_at: "2026-11-14T10:00:00Z" },
  { id: "b", total: 500, status: "pending", is_test: false, phone: "+8801711111111", created_at: "2026-11-14T10:00:00Z" },
  { id: "c", total: 700, status: "shipped", is_test: false, phone: "01822222222", created_at: "2026-11-14T10:00:00Z" },
  { id: "t", total: 9999, status: "delivered", is_test: true, phone: "01933333333", created_at: "2026-11-14T10:00:00Z" },
  { id: "x", total: 300, status: "cancelled", is_test: false, phone: "01844444444", created_at: "2026-11-14T10:00:00Z" },
  { id: "r", total: 400, status: "returned", is_test: false, phone: "01855555555", created_at: "2026-11-14T10:00:00Z" },
];

describe("test orders are excluded", () => {
  it("from sales totals", () => expect(totalSales(orders)).toBe(2200));
  it("from the chart", () => expect(lastNDaysRevenue(orders, 1, new Date("2026-11-14T12:00:00Z"))[0]!.revenue).toBe(2200));
  it("from best sellers", () => {
    const items = [{ order_id: "t", product_id: "p", product_name: "P", quantity: 5, unit_price: 100 }];
    expect(topProducts(items, orders)).toEqual([]);
  });
  it("from customer counts (same phone counted once)", () => expect(uniqueCustomers(orders)).toBe(4));
  it("test order never counts as a sale", () => expect(countsAsSale({ status: "delivered", is_test: true })).toBe(false));
});

describe("delivered vs pending sales", () => {
  it("delivered sales only counts delivered real orders", () => expect(deliveredSales(orders)).toBe(1000));
  it("pending sales excludes delivered, cancelled and returned", () => expect(pendingSales(orders)).toBe(1200));
});

describe("orders filter and statuses", () => {
  it("real/test/all filter", () => {
    expect(filterOrdersByKind(orders, "test").map((o) => o.id)).toEqual(["t"]);
    expect(filterOrdersByKind(orders, "real")).toHaveLength(5);
    expect(filterOrdersByKind(orders, "all")).toHaveLength(6);
  });
  it("returned is a valid status", () => expect(isOrderStatus("returned")).toBe(true));
});

describe("short order numbers", () => {
  it("shows DK-1001", () => expect(orderLabel({ id: "uuid", order_number: 1001 })).toBe("DK-1001"));
});

describe("Dhaka dates", () => {
  it("dd/mm/yyyy in Dhaka time (late UTC evening is next day in Dhaka)", () => {
    expect(formatDate("2026-11-14T20:30:00Z")).toBe("15/11/2026");
    expect(formatDateTime("2026-11-14T16:46:00Z")).toBe("14/11/2026, 22:46");
    expect(dhakaDayKey("2026-11-14T17:59:00Z")).toBe("2026-11-14");
    expect(dhakaDayKey("2026-11-14T18:00:00Z")).toBe("2026-11-15");
  });
});
