import { describe, expect, it } from "vitest";
import { normalizeHomepage, offerProducts, SECTION_IDS } from "@/lib/homepage";
import type { Product } from "@/lib/catalog";

const p = (o: Partial<Product>) => ({ id: o.slug, slug: "x", is_active: true, price: 100, compare_at_price: null, created_at: "2026-01-01", ...o }) as Product;

describe("homepage layout", () => {
  it("keeps saved order and appends missing sections hidden", () => {
    const r = normalizeHomepage({ sections: [{ id: "featured", visible: true }, { id: "bogus", visible: true }, { id: "featured", visible: false }] });
    expect(r.sections[0]).toEqual({ id: "featured", visible: true });
    expect(r.sections).toHaveLength(SECTION_IDS.length);
    expect(r.sections.slice(1).every((s) => !s.visible)).toBe(true);
  });
  it("special offers only include discounted active products, biggest discount first", () => {
    const list = [p({ slug: "a", compare_at_price: 120 }), p({ slug: "b", compare_at_price: 200 }), p({ slug: "c" }), p({ slug: "d", compare_at_price: 300, is_active: false })];
    expect(offerProducts(list).map((x) => x.slug)).toEqual(["b", "a"]);
  });
});

import { bestSellers, normalizePromos, DEFAULT_HOMEPAGE } from "@/lib/homepage";
import { cleanSocial, normalizeSupport } from "@/lib/support";
import { isEmail } from "@/components/Newsletter";

describe("homepage v3", () => {
  it("default order is hero, categories, featured, promos, new arrivals, best sellers", () => {
    expect(DEFAULT_HOMEPAGE.sections.slice(0, 6).map((s) => s.id)).toEqual(["hero", "categories", "featured", "promos", "newArrivals", "bestSellers"]);
  });
  it("best sellers follow the real sales ranking and skip inactive products", () => {
    const list = [p({ id: "a", slug: "a" }), p({ id: "b", slug: "b" }), p({ id: "c", slug: "c", is_active: false })];
    expect(bestSellers(list, ["c", "b", "a"]).map((x) => x.slug)).toEqual(["b", "a"]);
    expect(bestSellers(list, [])).toEqual([]);
  });
  it("promo links only go to this site or https", () => {
    const r = normalizePromos([{ title: "x", ctaLink: "javascript:alert(1)" }, { title: "y", ctaLink: "/category/gadgets", imageUrl: "http://x" }]);
    expect(r[0]!.ctaLink).toBe("/shop");
    expect(r[1]!.ctaLink).toBe("/category/gadgets");
    expect(r[1]!.imageUrl).toBeNull();
  });
  it("social links must be https on their own site", () => {
    expect(cleanSocial("https://instagram.com/comfortz", /(^|\.)instagram\.com$/)).toBe("https://instagram.com/comfortz");
    expect(normalizeSupport({ tiktokUrl: "https://evil.com/@x" }).tiktokUrl).toBe("");
  });
  it("newsletter accepts only real-looking emails", () => {
    expect(isEmail("a@b.co")).toBe(true);
    expect(isEmail("not-an-email")).toBe(false);
  });
});
