import { Truck, ShieldCheck, RotateCcw, Star, Heart, Gift, Sparkles, Clock, Phone, Leaf, type LucideIcon } from "lucide-react";
import type { Product } from "./catalog";

export {
  DEFAULT_LANDING_SETTINGS, normalizeLandingSettings, pickRelatedProducts, isSectionAllowedBySettings,
  type LandingPageSettings, type RelatedProductsSettings, type RelatedMode, type RelatedLayout,
} from "./landing-settings";

export type SectionBackground = "white" | "soft" | "tint";
export type SectionBase = { enabled: boolean; background: SectionBackground };

export type SectionType =
  | "product_showcase"
  | "video_showcase"
  | "product_details"
  | "image_text"
  | "problem_solution"
  | "benefits"
  | "reviews"
  | "faq"
  | "delivery_returns"
  | "trust_payment"
  | "product_grid"
  | "hero"
  | "rich_text"
  | "cta";

export const SECTION_TYPES: { type: SectionType; label: string; help: string }[] = [
  { type: "product_showcase", label: "Product Hero", help: "Image gallery + price, variants, quantity, Add to Cart & Buy Now (no text overlap)" },
  { type: "video_showcase", label: "Product Video", help: "YouTube, Vimeo, or uploaded MP4 video with optional purchase buttons" },
  { type: "product_details", label: "Overview, Specs & Package", help: "Separate blocks for overview, key features, specs, how to use & what's included" },
  { type: "image_text", label: "Image with Text", help: "Clean side-by-side photo and description (stacked on mobile)" },
  { type: "problem_solution", label: "Problem & Solution", help: "Before/after comparison with separate photos and descriptions" },
  { type: "benefits", label: "Product Benefits", help: "3–4 highlight cards with icons" },
  { type: "reviews", label: "Customer Reviews", help: "Approved customer reviews with a submission form (admin-moderated)" },
  { type: "faq", label: "FAQ", help: "Expandable frequently asked questions" },
  { type: "delivery_returns", label: "Delivery & Returns", help: "Shipping times, charges, and return/refund policy" },
  { type: "trust_payment", label: "Trust & Payment Info", help: "Cash on Delivery, bKash, Nagad, and warranty assurance" },
  { type: "product_grid", label: "Related Products Grid", help: "Show active products from categories or your own pick" },
  { type: "hero", label: "Promotional Banner", help: "Banner image with headline and button (separated by default; optional overlay)" },
  { type: "rich_text", label: "Text Block", help: "A heading and formatted paragraphs" },
  { type: "cta", label: "Final Call to Action", help: "Closing headline with a prominent order button" },
];

export const BENEFIT_ICONS: Record<string, LucideIcon> = { truck: Truck, shield: ShieldCheck, return: RotateCcw, star: Star, heart: Heart, gift: Gift, sparkles: Sparkles, clock: Clock, phone: Phone, leaf: Leaf };
export const ICON_LABELS: Record<string, string> = { truck: "Delivery", shield: "Guarantee", return: "Easy returns", star: "Star", heart: "Heart", gift: "Gift", sparkles: "Sparkle", clock: "Fast", phone: "Support", leaf: "Natural" };

export type HeroContent = { image: string; title: string; subtitle: string; ctaText: string; ctaLink: string; overlayMode: boolean };
export type RichTextContent = { title: string; body: string };
export type ProductGridContent = { title: string; mode: "category" | "manual"; categoryId: string; productIds: string[]; limit: number; layout: "grid" | "carousel" };
export type Benefit = { icon: string; title: string; description: string };
export type BenefitsContent = { title: string; items: Benefit[] };
export type ProductHeroLayout = "split" | "stacked" | "centered";
export type ProductShowcaseContent = {
  productId: string;
  image: string;
  extraImages: string[];
  layout: ProductHeroLayout;
  badge: string;
  title: string;
  mainDescription: string;
  subDescription: string;
  addToCartLabel: string;
  buyNowLabel: string;
  fallbackLink: string;
};
export type ProblemSolutionContent = {
  heading: string;
  subheading: string;
  problemBadge: string;
  problemTitle: string;
  problemBody: string;
  problemImage: string;
  solutionBadge: string;
  solutionTitle: string;
  solutionBody: string;
  solutionImage: string;
};
export type VideoShowcaseContent = {
  badge: string;
  title: string;
  subtitle: string;
  youtubeUrl: string;
  videoUrl: string;
  posterImage: string;
  productId: string;
  showActions: boolean;
  addToCartLabel: string;
  buyNowLabel: string;
  ctaLink: string;
};
export type SpecRow = { label: string; value: string };
export type ProductDetailsContent = {
  overviewTitle: string;
  overviewBody: string;
  featuresTitle: string;
  features: string[];
  specsTitle: string;
  specs: SpecRow[];
  howToUseTitle: string;
  howToUse: string;
  whatsIncludedTitle: string;
  whatsIncluded: string[];
};
export type ImageTextContent = {
  image: string;
  imagePosition: "left" | "right";
  badge: string;
  title: string;
  body: string;
  ctaText: string;
  ctaLink: string;
};
export type FaqItem = { question: string; answer: string };
export type FaqContent = { title: string; subtitle: string; items: FaqItem[] };
export type DeliveryReturnsContent = { title: string; deliveryTitle: string; deliveryBody: string; returnsTitle: string; returnsBody: string };
export type TrustPaymentContent = { title: string; subtitle: string; items: Benefit[] };

const str = (v: unknown, max = 500) => (typeof v === "string" ? v.slice(0, max) : "");
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const httpsImg = (v: unknown) => { const s = str(v, 1000).trim(); return s.startsWith("https://") ? s : ""; };

export function sectionMeta(v: unknown): SectionBase {
  const o = obj(v);
  const bg = o["background"];
  return {
    enabled: o["enabled"] !== false,
    background: bg === "soft" || bg === "tint" ? bg : "white",
  };
}

export function sectionBgClass(bg: SectionBackground): string {
  if (bg === "soft") return "bg-muted/40";
  if (bg === "tint") return "bg-tint/45";
  return "bg-background";
}

/** Same-site paths or https links only. */
export function safeHref(v: string): string {
  const s = v.trim();
  if (/^\/(?!\/)/.test(s)) return s;
  try { const u = new URL(s); return u.protocol === "https:" ? u.toString() : ""; } catch { return ""; }
}

/** Extracts a YouTube video ID from standard watch, share, shorts or embed links and returns a safe nocookie embed URL. */
export function youtubeEmbedUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  let id = "";
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) {
    id = s;
  } else {
    try {
      const u = new URL(s);
      const host = u.hostname.replace(/^www\./, "").toLowerCase();
      if (host === "youtu.be") id = u.pathname.split("/").filter(Boolean)[0] ?? "";
      else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
        if (u.pathname === "/watch") id = u.searchParams.get("v") ?? "";
        else {
          const parts = u.pathname.split("/").filter(Boolean);
          if (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") id = parts[1] ?? "";
        }
      }
    } catch { return ""; }
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : "";
}

/** Extracts a Vimeo video ID and returns a safe player embed URL. */
export function vimeoEmbedUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host !== "vimeo.com" && host !== "player.vimeo.com") return "";
    const parts = u.pathname.split("/").filter(Boolean);
    const id = parts.find((p) => /^\d{6,12}$/.test(p)) ?? "";
    return id ? `https://player.vimeo.com/video/${id}?dnt=1` : "";
  } catch { return ""; }
}

/** Resolves either YouTube or Vimeo embed URL from a single video link input. */
export function videoEmbedUrl(raw: string): string {
  return youtubeEmbedUrl(raw) || vimeoEmbedUrl(raw);
}

export function normalizeHero(v: unknown): HeroContent {
  const o = obj(v);
  const image = str(o['image'], 1000);
  return {
    image: image.startsWith("https://") ? image : "",
    title: str(o['title'], 150),
    subtitle: str(o['subtitle'], 300),
    ctaText: str(o['ctaText'], 40),
    ctaLink: str(o['ctaLink'], 500),
    overlayMode: o['overlayMode'] === true,
  };
}
export function normalizeProductShowcase(v: unknown): ProductShowcaseContent {
  const o = obj(v);
  const layout: ProductHeroLayout = o['layout'] === "stacked" || o['layout'] === "centered" ? o['layout'] : "split";
  const extraImages = (Array.isArray(o['extraImages']) ? o['extraImages'] : []).map(httpsImg).filter(Boolean).slice(0, 8);
  return {
    productId: str(o['productId'], 64),
    image: httpsImg(o['image']),
    extraImages,
    layout,
    badge: str(o['badge'], 60),
    title: str(o['title'], 160),
    mainDescription: str(o['mainDescription'], 1200),
    subDescription: str(o['subDescription'], 1200),
    addToCartLabel: str(o['addToCartLabel'], 40) || "Add to Cart",
    buyNowLabel: str(o['buyNowLabel'], 40) || "Buy Now",
    fallbackLink: str(o['fallbackLink'], 500) || "/shop",
  };
}
export function normalizeProblemSolution(v: unknown): ProblemSolutionContent {
  const o = obj(v);
  return {
    heading: str(o['heading'], 150),
    subheading: str(o['subheading'], 300),
    problemBadge: str(o['problemBadge'], 50) || "The Problem",
    problemTitle: str(o['problemTitle'], 150),
    problemBody: str(o['problemBody'], 1200),
    problemImage: httpsImg(o['problemImage']),
    solutionBadge: str(o['solutionBadge'], 50) || "The Solution",
    solutionTitle: str(o['solutionTitle'], 150),
    solutionBody: str(o['solutionBody'], 1200),
    solutionImage: httpsImg(o['solutionImage']),
  };
}
export function normalizeVideoShowcase(v: unknown): VideoShowcaseContent {
  const o = obj(v);
  return {
    badge: str(o['badge'], 50),
    title: str(o['title'], 150),
    subtitle: str(o['subtitle'], 400),
    youtubeUrl: str(o['youtubeUrl'], 500),
    videoUrl: httpsImg(o['videoUrl']),
    posterImage: httpsImg(o['posterImage']),
    productId: str(o['productId'], 64),
    showActions: o['showActions'] !== false,
    addToCartLabel: str(o['addToCartLabel'], 40) || "Add to Cart",
    buyNowLabel: str(o['buyNowLabel'], 40) || "Buy Now",
    ctaLink: str(o['ctaLink'], 500) || "/shop",
  };
}
export function normalizeRichText(v: unknown): RichTextContent { const o = obj(v); return { title: str(o['title'], 150), body: str(o['body'], 5000) }; }
export function normalizeProductGrid(v: unknown): ProductGridContent {
  const o = obj(v);
  const ids = Array.isArray(o['productIds']) ? o['productIds'].filter((x): x is string => typeof x === "string").slice(0, 24) : [];
  const limit = Math.min(24, Math.max(1, Math.round(Number(o['limit']) || 8)));
  return { title: str(o['title'], 150), mode: o['mode'] === "manual" ? "manual" : "category", categoryId: str(o['categoryId'], 64), productIds: ids, limit, layout: o['layout'] === "carousel" ? "carousel" : "grid" };
}
export function normalizeBenefits(v: unknown): BenefitsContent {
  const o = obj(v);
  const items = (Array.isArray(o['items']) ? o['items'] : []).slice(0, 4).map((i) => { const b = obj(i); const icon = str(b['icon'], 20); return { icon: icon in BENEFIT_ICONS ? icon : "star", title: str(b['title'], 80), description: str(b['description'], 250) }; });
  return { title: str(o['title'], 150), items };
}
export function normalizeProductDetails(v: unknown): ProductDetailsContent {
  const o = obj(v);
  const features = (Array.isArray(o['features']) ? o['features'] : []).map((x) => str(x, 200)).slice(0, 12);
  const specs = (Array.isArray(o['specs']) ? o['specs'] : []).slice(0, 16).map((x) => { const r = obj(x); return { label: str(r['label'], 80), value: str(r['value'], 200) }; });
  const whatsIncluded = (Array.isArray(o['whatsIncluded']) ? o['whatsIncluded'] : []).map((x) => str(x, 160)).slice(0, 12);
  return {
    overviewTitle: str(o['overviewTitle'], 120),
    overviewBody: str(o['overviewBody'], 3000),
    featuresTitle: str(o['featuresTitle'], 120),
    features,
    specsTitle: str(o['specsTitle'], 120),
    specs,
    howToUseTitle: str(o['howToUseTitle'], 120),
    howToUse: str(o['howToUse'], 2000),
    whatsIncludedTitle: str(o['whatsIncludedTitle'], 120),
    whatsIncluded,
  };
}
export function normalizeImageText(v: unknown): ImageTextContent {
  const o = obj(v);
  return {
    image: httpsImg(o['image']),
    imagePosition: o['imagePosition'] === "right" ? "right" : "left",
    badge: str(o['badge'], 50),
    title: str(o['title'], 150),
    body: str(o['body'], 2000),
    ctaText: str(o['ctaText'], 40),
    ctaLink: str(o['ctaLink'], 500),
  };
}
export function normalizeFaq(v: unknown): FaqContent {
  const o = obj(v);
  const items = (Array.isArray(o['items']) ? o['items'] : []).slice(0, 15).map((x) => { const r = obj(x); return { question: str(r['question'], 200), answer: str(r['answer'], 1000) }; });
  return { title: str(o['title'], 150), subtitle: str(o['subtitle'], 300), items };
}
export function normalizeDeliveryReturns(v: unknown): DeliveryReturnsContent {
  const o = obj(v);
  return {
    title: str(o['title'], 150),
    deliveryTitle: str(o['deliveryTitle'], 100) || "Delivery Information",
    deliveryBody: str(o['deliveryBody'], 1500),
    returnsTitle: str(o['returnsTitle'], 100) || "Return & Refund Policy",
    returnsBody: str(o['returnsBody'], 1500),
  };
}
export function normalizeTrustPayment(v: unknown): TrustPaymentContent {
  const o = obj(v);
  const items = (Array.isArray(o['items']) ? o['items'] : []).slice(0, 4).map((i) => { const b = obj(i); const icon = str(b['icon'], 20); return { icon: icon in BENEFIT_ICONS ? icon : "shield", title: str(b['title'], 80), description: str(b['description'], 200) }; });
  return { title: str(o['title'], 150), subtitle: str(o['subtitle'], 300), items };
}

export type ReviewItem = { name: string; rating: number; text: string };
export type ReviewsContent = { title: string; subtitle: string; allowSubmissions: boolean; items: ReviewItem[] };
export type CtaContent = { title: string; subtitle: string; ctaText: string; ctaLink: string };

export function normalizeReviews(v: unknown): ReviewsContent {
  const o = obj(v);
  const items = (Array.isArray(o['items']) ? o['items'] : []).slice(0, 6).map((i) => {
    const r = obj(i);
    return { name: str(r['name'], 60), rating: Math.min(5, Math.max(1, Math.round(Number(r['rating']) || 5))), text: str(r['text'], 400) };
  });
  return { title: str(o['title'], 150), subtitle: str(o['subtitle'], 300), allowSubmissions: o['allowSubmissions'] !== false, items };
}
export function normalizeCta(v: unknown): CtaContent {
  const o = obj(v);
  return { title: str(o['title'], 150), subtitle: str(o['subtitle'], 300), ctaText: str(o['ctaText'], 40), ctaLink: str(o['ctaLink'], 500) };
}

/** Ready-made campaign layout. Reviews start empty: only real customer quotes should be added. */
export const CAMPAIGN_TEMPLATE: SectionType[] = ["product_showcase", "problem_solution", "video_showcase", "benefits", "reviews", "cta"];
export const PRODUCT_LANDING_TEMPLATE: SectionType[] = ["product_showcase", "product_details", "video_showcase", "benefits", "reviews", "faq", "delivery_returns", "trust_payment", "cta"];

export function defaultContent(type: SectionType): unknown {
  switch (type) {
    case "hero": return { enabled: true, background: "white", overlayMode: false, image: "", title: "Your big headline", subtitle: "A short line that explains the offer", ctaText: "Shop Now", ctaLink: "/shop" };
    case "product_showcase": return {
      enabled: true, background: "white", layout: "split",
      productId: "", image: "", extraImages: [], badge: "", title: "",
      mainDescription: "Explain the biggest benefit in 1–2 clear sentences so shoppers immediately understand why they need it.",
      subDescription: "Cash on Delivery available across Bangladesh.",
      addToCartLabel: "Add to Cart", buyNowLabel: "Buy Now", fallbackLink: "/shop",
    };
    case "product_details": return {
      enabled: true, background: "soft",
      overviewTitle: "Product Overview", overviewBody: "",
      featuresTitle: "Key Features", features: [""],
      specsTitle: "Technical Specifications", specs: [{ label: "", value: "" }],
      howToUseTitle: "How to Use", howToUse: "",
      whatsIncludedTitle: "What's Included", whatsIncluded: [""],
    };
    case "image_text": return {
      enabled: true, background: "white", image: "", imagePosition: "left",
      badge: "", title: "Built for everyday use", body: "Add a clear story or highlight about this product.",
      ctaText: "", ctaLink: "",
    };
    case "problem_solution": return {
      enabled: true, background: "white",
      heading: "Why customers switch to this", subheading: "See the everyday frustration this product solves.",
      problemBadge: "The Problem", problemTitle: "Tired of slow, unreliable alternatives?",
      problemBody: "Describe the everyday pain point your customers face without this product.", problemImage: "",
      solutionBadge: "The Solution", solutionTitle: "Built for effortless everyday comfort",
      solutionBody: "Explain clearly how this product fixes the problem and saves time or money.", solutionImage: "",
    };
    case "video_showcase": return {
      enabled: true, background: "soft",
      badge: "Watch in Action", title: "See how it works",
      subtitle: "Real product demo before you order — Cash on Delivery available nationwide.",
      youtubeUrl: "", videoUrl: "", posterImage: "", productId: "", showActions: true,
      addToCartLabel: "Add to Cart", buyNowLabel: "Buy Now", ctaLink: "/shop",
    };
    case "rich_text": return { enabled: true, background: "white", title: "About this offer", body: "Write your text here." };
    case "product_grid": return { enabled: true, background: "white", title: "You May Also Like", mode: "category", categoryId: "", productIds: [], limit: 4, layout: "grid" };
    case "benefits": return { enabled: true, background: "tint", title: "Why shop with us", items: [
      { icon: "truck", title: "Fast delivery", description: "All over Bangladesh" },
      { icon: "shield", title: "Quality checked", description: "Every item inspected" },
      { icon: "return", title: "Easy returns", description: "Hassle-free returns" },
    ] };
    case "reviews": return { enabled: true, background: "white", title: "What our customers say", subtitle: "Verified feedback approved by our team.", allowSubmissions: true, items: [] };
    case "faq": return { enabled: true, background: "soft", title: "Frequently Asked Questions", subtitle: "", items: [{ question: "Is Cash on Delivery available?", answer: "Yes, we deliver nationwide across Bangladesh with Cash on Delivery." }] };
    case "delivery_returns": return {
      enabled: true, background: "white", title: "Delivery & Returns",
      deliveryTitle: "Nationwide Delivery", deliveryBody: "Inside Dhaka: 1–2 business days.\nOutside Dhaka: 2–4 business days via trusted courier.",
      returnsTitle: "Easy Return & Refund", returnsBody: "Check your parcel at delivery. Easy replacement or refund for damaged or wrong items within 7 days.",
    };
    case "trust_payment": return {
      enabled: true, background: "tint", title: "Shop with Confidence", subtitle: "Safe, transparent ordering across Bangladesh.",
      items: [
        { icon: "truck", title: "Cash on Delivery", description: "Pay only after receiving your order" },
        { icon: "shield", title: "bKash & Nagad", description: "Verified mobile payment accepted" },
        { icon: "return", title: "7-Day Easy Return", description: "Hassle-free replacement policy" },
      ],
    };
    case "cta": return { enabled: true, background: "white", title: "Ready to order?", subtitle: "Cash on delivery all over Bangladesh.", ctaText: "Shop Now", ctaLink: "/shop" };
  }
}

/** Products for a grid section, only active products from the public catalog. */
export function pickGridProducts(c: ProductGridContent, products: Product[]): Product[] {
  if (c.mode === "manual") {
    const byId = new Map(products.map((p) => [p.id, p]));
    return c.productIds.flatMap((id) => byId.get(id) ?? []);
  }
  return products.filter((p) => !c.categoryId || p.category_id === c.categoryId).slice(0, c.limit);
}

export function landingSlug(v: string) {
  return v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

/** Swap a section with its neighbour; returns new order or the same array at the edges. */
export function moveItem<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const j = index + dir;
  if (j < 0 || j >= list.length) return list;
  const next = list.slice();
  [next[index], next[j]] = [next[j]!, next[index]!];
  return next;
}
