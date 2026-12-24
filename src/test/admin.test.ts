import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/supabase/client", () => ({ supabase: {} }));
import { isOrderStatus, totalSales } from "@/lib/admin";

describe("admin rules", () => {
  it("total sales excludes cancelled orders", () => {
    expect(totalSales([{ total: 1000, status: "pending" }, { total: "500", status: "delivered" }, { total: 900, status: "cancelled" }])).toBe(1500);
  });
  it("only allows the five order statuses", () => {
    expect(isOrderStatus("shipped")).toBe(true);
    expect(isOrderStatus("refunded")).toBe(false);
  });
});
