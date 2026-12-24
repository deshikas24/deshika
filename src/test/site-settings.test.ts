import { describe, expect, it } from "vitest";
import { normalizeStorefront, safeLink, DEFAULT_ANNOUNCEMENTS } from "@/lib/site-settings";
import { shopListing } from "@/lib/shop-sort";
import type { Product } from "@/lib/catalog";
import { passwordProblem } from "@/lib/password";

describe("storefront settings", () => {
  it("no longer carries admin colour overrides", () => {
    expect(Object.keys(normalizeStorefront({ deepColor: "#270FDD", primaryColor: "#FF9E02" }))).not.toContain("deepColor");
  });
  it("uses the three Bangla announcement lines until the admin saves their own", () => {
    expect(normalizeStorefront({}).announcementItems).toEqual(["সারা বাংলাদেশে ক্যাশ অন ডেলিভারি", "সহজ রিটার্ন সুবিধা", "প্রথম অর্ডারে বিশেষ ছাড়"]);
    expect(normalizeStorefront({ announcementItems: ["", "Easy returns"] }).announcementItems).toEqual(["", "Easy returns", ""]);
    expect(DEFAULT_ANNOUNCEMENTS).toHaveLength(3);
  });
  it("banner button only links to this site or https", () => {
    expect(safeLink("/shop?sort=deals")).toBe("/shop?sort=deals");
    expect(safeLink("https://comfortz.xyz/landing/x")).toBe("https://comfortz.xyz/landing/x");
    expect(safeLink("javascript:alert(1)")).toBe("/shop");
    expect(safeLink("//evil.com")).toBe("/shop");
    expect(normalizeStorefront({}).heroCtaLink).toBe("/shop");
  });
  it("only accepts https banner images", () => {
    expect(normalizeStorefront({ heroImageUrl: "javascript:x" }).heroImageUrl).toBeNull();
  });
});

describe("password rules", () => {
  it("requires 8 characters with letters and numbers", () => {
    expect(passwordProblem("abc1234")).not.toBeNull();
    expect(passwordProblem("abcdefgh")).not.toBeNull();
    expect(passwordProblem("12345678")).not.toBeNull();
    expect(passwordProblem("abcd1234")).toBeNull();
  });
});

describe("slider images", () => {
  it("keeps older single banner as first slide and caps at 8", () => {
    expect(normalizeStorefront({ heroImageUrl: "https://a/x.jpg" }).heroImages).toEqual(["https://a/x.jpg"]);
    const many = Array.from({ length: 10 }, (_, i) => `https://a/${i}.jpg`);
    expect(normalizeStorefront({ heroImages: many }).heroImages).toHaveLength(8);
  });
});

describe("empty banner text", () => {
  it("keeps cleared title and button label empty", () => {
    const s = normalizeStorefront({ heroTitle: "", heroCtaLabel: "" });
    expect(s.heroTitle).toBe("");
    expect(s.heroCtaLabel).toBe("");
  });
});

describe("shop views", () => {
  const p = (slug: string, o: Partial<Product>) => ({ slug, is_active: true, is_featured: false, price: 100, compare_at_price: null, created_at: "2026-01-01", ...o }) as Product;
  const list = [p("old-deal", { compare_at_price: 200, created_at: "2026-01-01" }), p("new", { created_at: "2026-05-01" }), p("featured", { is_featured: true }), p("hidden", { is_active: false, compare_at_price: 500 })];
  it("Deals shows only discounted active products", () => {
    expect(shopListing(list, "deals").map((x) => x.slug)).toEqual(["old-deal"]);
  });
  it("New Arrivals is newest first and Best Sellers puts featured first", () => {
    expect(shopListing(list, "new")[0]!.slug).toBe("new");
    expect(shopListing(list, "best")[0]!.slug).toBe("featured");
  });
});
