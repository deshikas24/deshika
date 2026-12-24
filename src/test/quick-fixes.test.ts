import { describe, expect, it } from "vitest";
import { ShoppingBag, Watch, Shirt } from "lucide-react";
import { kpiCompare, plural } from "@/lib/dashboard";
import { categoryIcon } from "@/lib/category-icon";

describe("dashboard wording", () => {
  it("uses singular for one", () => expect(plural(1, "order")).toBe("1 order"));
  it("uses plural for many and zero", () => { expect(plural(2, "order")).toBe("2 orders"); expect(plural(0, "order")).toBe("0 orders"); });
  it("kpi shows real numbers and percent", () => expect(kpiCompare(6, 4)).toEqual({ current: 6, previous: 4, percent: 50 }));
  it("kpi percent is null with no previous period", () => expect(kpiCompare(3, 0).percent).toBeNull());
});

describe("category icons", () => {
  it("matches watches", () => expect(categoryIcon("Watches")).toBe(Watch));
  it("matches hoodies to clothing", () => expect(categoryIcon("Hoodies")).toBe(Shirt));
  it("falls back to a bag", () => expect(categoryIcon("Misc")).toBe(ShoppingBag));
});
