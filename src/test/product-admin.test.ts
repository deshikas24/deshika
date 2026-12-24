import { describe, expect, it } from "vitest";
import { slugify, storagePathFromUrl, validateImageFile, validateProductForm } from "@/lib/product-admin";

const base = { name: "Cotton Tee", description: "", price: "1250", stock: "10", categoryId: "", status: "active" as const, seoTitle: "", seoDescription: "" };

describe("product form rules", () => {
  it("rejects a price that is not a number", () => {
    const r = validateProductForm({ ...base, price: "abc" });
    expect(r.ok).toBe(false);
  });
  it("rejects negative or fractional stock", () => {
    expect(validateProductForm({ ...base, stock: "-1" }).ok).toBe(false);
    expect(validateProductForm({ ...base, stock: "2.5" }).ok).toBe(false);
  });
  it("requires a product name", () => {
    expect(validateProductForm({ ...base, name: "  " }).ok).toBe(false);
  });
  it("draft status hides the product from the shop", () => {
    const r = validateProductForm({ ...base, status: "draft", price: "1250.50" });
    expect(r.ok && r.data.is_active).toBe(false);
    expect(r.ok && r.data.price).toBe(1250.5);
  });
  it("only accepts image files up to 5 MB", () => {
    expect(validateImageFile({ type: "image/png", size: 5 * 1024 * 1024 })).toBeNull();
    expect(validateImageFile({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).not.toBeNull();
    expect(validateImageFile({ type: "application/pdf", size: 100 })).not.toBeNull();
  });
  it("builds web-safe slugs and recognises our own photo links", () => {
    expect(slugify("Classic Cotton Tee!")).toBe("classic-cotton-tee");
    expect(storagePathFromUrl("https://x.supabase.co/storage/v1/object/public/product-images/products/a.jpg")).toBe("products/a.jpg");
    expect(storagePathFromUrl("https://images.unsplash.com/photo.jpg")).toBeNull();
  });
});
