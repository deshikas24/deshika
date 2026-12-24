import { describe, expect, it } from "vitest";
import { cleanFacebook, normalizeSupport, whatsappLink } from "@/lib/support";
import { homepageCategories, makePrimary, validateCategoryIcon } from "@/lib/category-admin";

describe("support contacts", () => {
  it("adds Bangladesh code to local WhatsApp numbers", () => expect(whatsappLink("01897174887")).toBe("https://wa.me/8801897174887"));
  it("rejects non-Facebook links", () => expect(cleanFacebook("https://evil.com/x")).toBe(""));
  it("keeps m.me links", () => expect(normalizeSupport({ facebookUrl: "https://m.me/comfortz" }).facebookUrl).toBe("https://m.me/comfortz"));
});
describe("categories", () => {
  it("homepage shows only active categories switched on, in order", () => {
    const r = homepageCategories([{ id: "b", sort_order: 2, is_active: true, show_on_homepage: true }, { id: "a", sort_order: 1, is_active: true, show_on_homepage: true }, { id: "c", sort_order: 0, is_active: true, show_on_homepage: false }, { id: "d", sort_order: 0, is_active: false, show_on_homepage: true }]);
    expect(r.map((c) => c.id)).toEqual(["a", "b"]);
  });
  it("accepts SVG icons, rejects over 2 MB", () => {
    expect(validateCategoryIcon({ type: "image/svg+xml", size: 1000 })).toBeNull();
    expect(validateCategoryIcon({ type: "image/png", size: 3 * 1024 * 1024 })).not.toBeNull();
  });
  it("primary image moves to the front", () => expect(makePrimary(["a", "b", "c"], 2)).toEqual(["c", "a", "b"]));
});
