import { describe, it, expect } from "vitest";
import { DEFAULT_SEO, normalizeSeo } from "@/lib/seo";
import { canRequestReturn } from "@/lib/returns";

describe("phase 1 catalog & SEO", () => {
  it("default home description is the new gadgets/home/baby text", () => {
    expect(DEFAULT_SEO.homeDescription).toBe("Comfort Z — Bangladesh's online shop for smart gadgets, kitchen & home accessories, and baby products. Cash on Delivery available all over Bangladesh.");
    expect(normalizeSeo({}).homeDescription).not.toMatch(/clothing/);
  });
  it("only delivered orders can request a return", () => {
    expect(canRequestReturn("delivered", false)).toBe(true);
    expect(canRequestReturn("shipped", false)).toBe(false);
  });
});
