import { Link } from "@tanstack/react-router";
import { OPEN_COOKIE_SETTINGS } from "./TrackingManager";
import { useMounted } from "@/hooks/use-mounted";
import { useQuery } from "@tanstack/react-query";
import { pagesQuery, storefrontQuery, supportQuery } from "@/lib/catalog.queries";
import { Phone } from "lucide-react";
import { Button } from "./ui/button";

const SOCIAL_ICONS = {
  facebookUrl: { label: "Facebook", path: "M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z" },
  instagramUrl: { label: "Instagram", path: "M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16M12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63c-.79.3-1.46.72-2.13 1.38A5.9 5.9 0 0 0 .63 4.14C.33 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.3.79.72 1.46 1.38 2.13a5.9 5.9 0 0 0 2.13 1.38c.76.3 1.64.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.9 5.9 0 0 0 2.13-1.38 5.9 5.9 0 0 0 1.38-2.13c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.9 5.9 0 0 0-1.38-2.13A5.9 5.9 0 0 0 19.86.63C19.1.33 18.22.13 16.95.07 15.67.01 15.26 0 12 0Zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z" },
  youtubeUrl: { label: "YouTube", path: "M23.5 6.2a3 3 0 0 0-2.12-2.13C19.5 3.56 12 3.56 12 3.56s-7.5 0-9.38.5A3 3 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3 3 0 0 0 2.12 2.13c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3 3 0 0 0 2.12-2.13A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.24 3.6-6.24 3.6Z" },
  tiktokUrl: { label: "TikTok", path: "M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.3 0 .6.04.88.13V9.4a6.34 6.34 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66 6.34 6.34 0 0 0 9.34 22a6.34 6.34 0 0 0 6.34-6.34V8.7a8.2 8.2 0 0 0 4.78 1.52V6.79c-.3 0-.59-.03-.87-.1Z" },
} as const;

/** CMS page slugs each footer link tries, in order; the link hides until one of them is published. */
const PAGE_LINKS = {
  returns: { label: "Returns & Refunds", slugs: ["return-policy", "returns", "refund-policy"] },
  delivery: { label: "Delivery Info", slugs: ["delivery-information", "delivery-info", "delivery"] },
  faq: { label: "FAQ", slugs: ["faq", "faqs"] },
  about: { label: "About Us", slugs: ["about-us", "about"] },
  terms: { label: "Terms & Conditions", slugs: ["terms-of-service", "terms-and-conditions", "terms"] },
} as const;

const linkCls = "inline-block py-1.5 text-muted-foreground transition-colors hover:text-primary";

export function SiteFooter() {
  const hydrated = useMounted();
  const settings = useQuery(storefrontQuery).data;
  const pageList = useQuery(pagesQuery).data;
  const support = useQuery(supportQuery).data;
  const footerLogo = hydrated ? settings?.footerLogoUrl : undefined;
  const published = new Set(((hydrated && pageList) || []).map((p) => p.slug));
  const page = (k: keyof typeof PAGE_LINKS) => {
    const slug = PAGE_LINKS[k].slugs.find((s) => published.has(s));
    return slug ? <li><Link to="/page/$slug" params={{ slug }} className={linkCls}>{PAGE_LINKS[k].label}</Link></li> : null;
  };
  const socials = hydrated && support ? (Object.keys(SOCIAL_ICONS) as (keyof typeof SOCIAL_ICONS)[]).filter((k) => support[k]) : [];
  return (
    <footer className="mt-10 border-t border-primary-border bg-tint text-foreground">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-9 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          {footerLogo ? <img src={footerLogo} alt="Comfort Z" className="h-12 max-w-[180px] object-contain" /> : <p className="font-display text-xl font-extrabold">Comfort<span className="text-primary"> Z</span></p>}
          {hydrated && settings?.footerDescription && <p className="mt-3 max-w-xs font-bn text-xs leading-6 text-muted-foreground sm:text-sm">{settings.footerDescription}</p>}
          <ul className="mt-4 flex gap-2">
            <li><a href="tel:01897174887" aria-label="Call Comfort Z" title="Call Comfort Z" className="grid size-9 place-items-center rounded-full border border-primary-border bg-card text-primary transition-colors hover:bg-primary hover:text-primary-foreground"><Phone className="size-4" /></a></li>
            {socials.map((k) => <li key={k}><a href={support?.[k]} target="_blank" rel="noopener noreferrer" aria-label={SOCIAL_ICONS[k].label} className="grid size-9 place-items-center rounded-full border border-primary-border bg-card text-primary transition-colors hover:bg-primary hover:text-primary-foreground"><svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true"><path d={SOCIAL_ICONS[k].path} /></svg></a></li>)}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-foreground">Shop</p>
          <ul className="mt-2.5 space-y-0.5 text-sm">
            <li><Link to="/shop" className={linkCls}>All Products</Link></li>
            <li><Link to="/shop" search={{ sort: "new" }} className={linkCls}>New Arrivals</Link></li>
            <li><Link to="/shop" search={{ sort: "best" }} className={linkCls}>Best Sellers</Link></li>
            <li><Link to="/shop" search={{ sort: "deals" }} className={linkCls}>Deals</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-foreground">Help</p>
          <ul className="mt-2.5 space-y-0.5 text-sm">
            <li><Link to="/account/orders" className={linkCls}>Track Your Order</Link></li>
            {page("returns")}{page("delivery")}{page("faq")}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-foreground">Company</p>
          <ul className="mt-2.5 space-y-0.5 text-sm">
            {page("about")}
            <li><Link to="/contact" className={linkCls}>Contact Us</Link></li>
            <li><Link to="/privacy" className={linkCls}>Privacy Policy</Link></li>
            {page("terms")}
            <li><Button type="button" variant="link" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))} className={`${linkCls} h-auto justify-start p-0 font-normal`}>Cookie settings</Button></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-primary-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} Comfort Z. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

/** Slim footer for campaign landing pages: only essential links, nothing to distract from the offer. */
export function MinimalFooter() {
  return (
    <footer className="mt-10 border-t bg-background text-brand-deep">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-6 text-sm sm:flex-row sm:justify-between">
        <p className="font-display font-extrabold">Comfort<span className="text-primary"> Z</span></p>
        <nav className="flex flex-wrap justify-center gap-x-5 opacity-80">
          <Link to="/shop" className="inline-block py-2 hover:underline">Shop</Link>
          <Link to="/contact" className="inline-block py-2 hover:underline">Contact</Link>
          <Link to="/privacy" className="inline-block py-2 hover:underline">Privacy</Link>
          <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))} className="inline-block py-2 hover:underline">Cookie settings</button>
        </nav>
        <p className="text-xs opacity-70">© {new Date().getFullYear()} Comfort Z</p>
      </div>
    </footer>
  );
}
