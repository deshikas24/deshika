import { describe, it, expect } from "vitest";
import { DEFAULT_SEO, normalizeSeo } from "@/lib/seo";
import { canRequestReturn } from "@/lib/returns";

describe("phase 1 catalog & SEO", () => {
  it("default home description is the Deshika store text", () => {
    expect(DEFAULT_SEO.homeDescription).toBe("Deshika (দেশিকা) — your online shop in Bangladesh. Quality products with Cash on Delivery all over Bangladesh.");
    expect(normalizeSeo({}).homeDescription).not.toMatch(/clothing/);
  });
  it("only delivered orders can request a return", () => {
    expect(canRequestReturn("delivered", false)).toBe(true);
    expect(canRequestReturn("shipped", false)).toBe(false);
  });
});
