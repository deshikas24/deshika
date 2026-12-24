import { describe, expect, it } from "vitest";
import { normalizePromo, safeLink, shouldShowPromo, PROMO_DELAY_MS } from "@/lib/promo";
import { flashSaleRemaining, formatCountdown } from "@/lib/flash-sale";
import { readWishlist } from "@/lib/wishlist";
import { validateProductForm } from "@/lib/product-admin";

describe("promo popup", () => {
  it("appears after 3 seconds", () => expect(PROMO_DELAY_MS).toBe(3000));
  it("is hidden when disabled", () => expect(shouldShowPromo(normalizePromo({ enabled: false, title: "Hi" }), false)).toBe(false));
  it("shows once per session", () => {
    const p = normalizePromo({ enabled: true, title: "Get 10% Off" });
    expect(shouldShowPromo(p, false)).toBe(true);
    expect(shouldShowPromo(p, true)).toBe(false);
  });
  it("rejects unsafe button links", () => {
    expect(safeLink("javascript:alert(1)")).toBe("");
    expect(safeLink("//evil.com")).toBe("");
    expect(safeLink("/shop")).toBe("/shop");
  });
});

describe("flash sale", () => {
  it("counts down to the end time and stops at zero", () => {
    const now = Date.parse("2026-10-29T10:00:00Z");
    expect(flashSaleRemaining("2026-10-29T11:00:00Z", now)).toBe(3_600_000);
    expect(flashSaleRemaining("2026-10-29T09:00:00Z", now)).toBe(0);
    expect(flashSaleRemaining(null, now)).toBe(0);
    expect(formatCountdown(90_061_000)).toBe("1d 01:01:01");
  });
  it("product form saves the end time", () => {
    const r = validateProductForm({ name: "Tee", description: "", price: "500", stock: "3", categoryId: "", status: "active", seoTitle: "", seoDescription: "", flashSaleEnd: "2026-11-01T12:00" });
    expect(r.ok && r.data.flash_sale_end_time).toBeTruthy();
  });
});

describe("guest wishlist", () => {
  it("keeps only product IDs", () => {
    const id = "6f1c2c1e-1111-4222-8333-444455556666";
    expect(readWishlist(JSON.stringify([id, id, "bad", 5]))).toEqual([id]);
    expect(readWishlist("not json")).toEqual([]);
  });
});
