import { describe, expect, it } from "vitest";
import {
  isSectionAllowedBySettings, landingSlug, moveItem, normalizeBenefits, normalizeHero, normalizeLandingSettings,
  pickRelatedProducts, safeHref, sectionMeta, videoEmbedUrl, vimeoEmbedUrl,
} from "@/lib/landing";
import { addCartItem } from "@/lib/checkout";
import type { Product } from "@/lib/catalog";
import { canRequestReturn } from "@/lib/returns";

describe("returns", () => {
  it("only delivered orders can be returned", () => {
    expect(canRequestReturn("delivered", false)).toBe(true);
    expect(canRequestReturn("shipped", false)).toBe(false);
  });
  it("only one request per order", () => expect(canRequestReturn("delivered", true)).toBe(false));
});

describe("landing pages", () => {
  it("moves sections up and down", () => {
    expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
  });
  it("benefits keep at most 4 items", () => {
    expect(normalizeBenefits({ items: Array(6).fill({ title: "x" }) }).items).toHaveLength(4);
  });
  it("button links allow site paths and https only", () => {
    expect(safeHref("/shop")).toBe("/shop");
    expect(safeHref("javascript:alert(1)")).toBe("");
    expect(safeHref("//evil.com")).toBe("");
  });
  it("makes web addresses", () => expect(landingSlug(" Eid Sale 2026! ")).toBe("eid-sale-2026"));
  it("keeps hero image and text separated by default (overlayMode defaults to false)", () => {
    expect(normalizeHero({ title: "Sale", image: "https://example.com/a.jpg" }).overlayMode).toBe(false);
    expect(normalizeHero({ overlayMode: true }).overlayMode).toBe(true);
  });
  it("supports YouTube and Vimeo video embed URLs", () => {
    expect(vimeoEmbedUrl("https://vimeo.com/123456789")).toBe("https://player.vimeo.com/video/123456789?dnt=1");
    expect(videoEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbedUrl("javascript:alert(1)")).toBe("");
  });
  it("reads section visibility and background defaults safely", () => {
    expect(sectionMeta({})).toEqual({ enabled: true, background: "white" });
    expect(sectionMeta({ enabled: false, background: "tint" })).toEqual({ enabled: false, background: "tint" });
  });
  it("hides section types disabled in page settings", () => {
    const settings = normalizeLandingSettings({ showVideo: false, showFaq: false });
    expect(isSectionAllowedBySettings("video_showcase", settings)).toBe(false);
    expect(isSectionAllowedBySettings("faq", settings)).toBe(false);
    expect(isSectionAllowedBySettings("product_showcase", settings)).toBe(true);
  });
  it("filters related products by enabled state, mode, active status, and excludes primary product", () => {
    const mk = (id: string, cat: string, active = true): Product => ({
      id, name: id, slug: id, description: null, price: 500, compare_at_price: null, stock: 5,
      images: [], is_active: active, is_featured: false, category_id: cat, seo_title: null, seo_description: null,
      flash_sale_end_time: null, video_url: null, features: [], faqs: [], created_at: "", updated_at: "",
    });
    const primary = mk("p1", "catA");
    const list = [primary, mk("p2", "catA"), mk("p3", "catA", false), mk("p4", "catB")];
    expect(pickRelatedProducts(normalizeLandingSettings({}).relatedProducts, list, primary)).toEqual([]);
    const sameCat = normalizeLandingSettings({ relatedProducts: { enabled: true, mode: "same_category", limit: 4 } }).relatedProducts;
    expect(pickRelatedProducts(sameCat, list, primary).map((p) => p.id)).toEqual(["p2"]);
    const byCats = normalizeLandingSettings({ relatedProducts: { enabled: true, mode: "categories", categoryIds: ["catB"], limit: 4 } }).relatedProducts;
    expect(pickRelatedProducts(byCats, list, primary).map((p) => p.id)).toEqual(["p4"]);
    const manual = normalizeLandingSettings({ relatedProducts: { enabled: true, mode: "manual", productIds: ["p4", "p2", "p1"], limit: 2 } }).relatedProducts;
    expect(pickRelatedProducts(manual, list, primary).map((p) => p.id)).toEqual(["p4", "p2"]);
  });
  it("adds requested quantity to cart clamped by stock", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(addCartItem([], id, 5, undefined, 3)).toEqual([{ productId: id, quantity: 3 }]);
    expect(addCartItem([], id, 2, undefined, 5)).toEqual([{ productId: id, quantity: 2 }]);
  });
});
