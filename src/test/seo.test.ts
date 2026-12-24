import { describe, expect, it } from "vitest";
import { DEFAULT_SEO, normalizeSeo, productJsonLd, productSeo, shareImage } from "@/lib/seo";
import { validateProductForm } from "@/lib/product-admin";
import type { Product } from "@/lib/catalog";

const product = {
  id: "p1", name: "Cotton Tee", slug: "cotton-tee", description: "Soft cotton tee.", price: 1250, stock: 0,
  images: ["https://images.unsplash.com/photo-1?w=800"], is_active: true, seo_title: null, seo_description: null,
} as unknown as Product;

describe("SEO rules", () => {
  it("homepage falls back to the default title and description when the saved ones are empty", () => {
    expect(normalizeSeo({ homeTitle: "  ", homeDescription: "" })).toEqual(DEFAULT_SEO);
    expect(normalizeSeo({ homeTitle: "Eid Sale" }).homeTitle).toBe("Eid Sale");
  });
  it("product SEO title overrides the default only when filled in", () => {
    expect(productSeo(product).title).toBe("Cotton Tee — Comfort Z");
    expect(productSeo({ ...product, seo_title: "Best tee in Dhaka" }).title).toBe("Best tee in Dhaka");
    expect(productSeo({ ...product, seo_description: "Custom" }).description).toBe("Custom");
  });
  it("product schema shows BDT price and out-of-stock availability", () => {
    const ld = productJsonLd(product);
    expect(ld.offers.priceCurrency).toBe("BDT");
    expect(ld.offers.price).toBe("1250.00");
    expect(ld.offers.availability).toBe("https://schema.org/OutOfStock");
  });
  it("share images are sized to 1200x630 for Unsplash", () => {
    expect(shareImage(product.images[0])).toContain("w=1200");
    expect(shareImage("/local.jpg")).toBeUndefined();
  });
  it("rejects an SEO title over 70 characters", () => {
    const r = validateProductForm({ name: "Tee", description: "", price: "10", stock: "1", categoryId: "", status: "active", seoTitle: "x".repeat(71), seoDescription: "" });
    expect(r.ok).toBe(false);
  });
});
