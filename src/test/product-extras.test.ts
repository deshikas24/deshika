import { describe, expect, it } from "vitest";
import { normalizeFaqs, youtubeEmbedUrl } from "@/lib/product-extras";
describe("product extras", () => {
  it("turns YouTube links into embed links", () => {
    expect(youtubeEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(youtubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  });
  it("rejects non-YouTube links", () => { expect(youtubeEmbedUrl("https://evil.com/watch?v=dQw4w9WgXcQ")).toBeNull(); });
  it("drops FAQ rows missing an answer", () => { expect(normalizeFaqs([{ question: "Q", answer: "" }, { question: "Size?", answer: "M" }])).toEqual([{ question: "Size?", answer: "M" }]); });
});
