# External hosting and direct Supabase reads

## What changed

Browser catalog and public settings queries now use `@supabase/supabase-js` directly. This includes products, categories, product options, header/footer logos, homepage, shipping, SEO, support, promotional settings, and public tracking configuration. The shared query cache and existing admin saves are retained.

The initial server-rendered page still uses public server functions. Browser navigation, stale-query refreshes, and admin-save invalidations use direct Supabase reads. This preserves search metadata and avoids hydration mismatches.

## Public environment variables

Configure these **before building** on an external host:

```text
VITE_SUPABASE_URL=https://fkunzlycbtlikpbulohd.supabase.co
VITE_SUPABASE_ANON_KEY=<your Supabase publishable or legacy anon key>
```

`VITE_SUPABASE_PUBLISHABLE_KEY` remains supported as a fallback alias. Never put a secret/service-role key in either browser variable. If both are configured, ANON_KEY takes precedence; they must refer to the same project as the server settings.

## Existing public read and admin write rules

The connected database already has RLS enabled and public reads granted. No policies were broadened or disabled for this change.

| Table | Anonymous visitors | Signed-in administrators |
| --- | --- | --- |
| products | Read active products only | Read all; create, update, delete |
| product_variants | Read options belonging to active products | Read all; create, update, delete |
| categories | Read active category rows only | Read all; create, update, delete |
| site_settings | Read only storefront, shipping, tracking, seo, promo, homepage, support | Read all; create and update |

Admin access is validated using `public.has_role(auth.uid(), 'admin')` and the protected `user_roles` table, never browser storage. Admin settings and catalog editors already write through the browser Supabase client under these rules.

The exact active-products/options and public-settings SQL is versioned in:

- `supabase/migrations/` (the original history is kept for reference in `docs/original-supabase/migrations`)

Apply the repository migration history when setting up a new Supabase project; do not replace these policies with `USING (true)` for products or settings. Private tracking tokens and order notification email settings remain inaccessible to anonymous visitors.

## Static-only Cloudflare Pages is not a complete deployment

This remains a TanStack Start application, not a standalone static React bundle. Merely uploading static assets will not make the entire application work. Direct browser catalog reads do **not** remove the initial server-rendering requirement.

Checkout, coupon validation, guest receipt verification, private sales ranking, marketing server events, admin token management, sitemap, and dynamic app manifest still require the server deployment and its environment variables. Order placement intentionally uses a service-role-only atomic SQL function: exposing its existing ownership parameter to anonymous callers would allow order-owner spoofing. Secret-backed operations cannot safely run in a browser.

Deploy the full server-capable application for a working store. Lovable publishing is one option, not a requirement; external hosting must run the complete TanStack Start output, including its server, and configure server Supabase credentials securely. See https://docs.lovable.dev/tips-tricks/self-hosting . A separate static-only conversion would need a secure redesign of these server-dependent features; it was not performed here.

## Cloudflare Pages with server rendering

This project now has an opt-in **server-capable** Pages build, using the existing Nitro integration (no duplicate Vite plugins or routing rewrite). Lovable preview/publishing keeps its platform-pinned target.

In Cloudflare Pages, connect the repository and configure:

| Setting | Value |
| --- | --- |
| Build command | `bun run build:pages` |
| Build output directory | `dist` |
| Root directory | Repository root |
| Build Node.js version | `22` or newer |
| Functions compatibility date | `2026-11-27` or newer |
| Functions compatibility flags | `nodejs_compat` |

The build explicitly selects `cloudflare-pages` when `NITRO_PRESET=cloudflare-pages` or Cloudflare's `CF_PAGES=1` is present. Nitro emits the complete Pages advanced-mode app: `dist/_worker.js/index.js` plus server chunks, public assets and `_routes.json`. Upload **all of `dist`**, not only the static assets. The adapter generates its own deployment configuration. Do not add `/* /index.html 200`, a static SPA fallback, or a second Cloudflare adapter.

### Environment variables and private secrets

Configure these separately for **Production and Preview** in Cloudflare Pages:

| Variable | Where needed | Value |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Build | External Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Build | Public anon/publishable key (or use `VITE_SUPABASE_PUBLISHABLE_KEY`) |
| `VITE_SITE_URL` | Build | The store's final public address, e.g. `https://your-domain.com` (used for canonical links, sitemap and robots.txt) |
| `SUPABASE_URL` | Functions runtime; build if prerendering | Same project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Functions runtime; build if prerendering | Same public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Encrypted Functions runtime secret only | Private service-role/secret key from the same external project |

Never prefix the private key with `VITE_`, commit it, place it in Wrangler `vars`, or put it in the browser. The existing checkout checks prices, stock, coupons and ownership server-side; it is unchanged. Tracking API tokens remain in the locked Supabase `tracking_secrets` table, not Cloudflare's public build variables. A missing runtime key can leave browser catalog refreshes working while initial server rendering, checkout or best sellers fails.

### Authentication and tracking

- In external Supabase Auth URL Configuration, add the actual deployed Pages/custom origin's `/login` and `/reset-password` URLs to the redirect allowlist. Keep existing Lovable URLs. Use the primary storefront origin as Site URL when going live there.
- Set the primary storefront URL in Admin → SEO so canonical URLs and the sitemap use the deployed domain.
- GTM, Meta Pixel and TikTok Pixel already initialize from the browser after advertising consent, only when a valid ID and enabled switch are saved in Admin → Tracking. Repeated initialization does not inject duplicate scripts. No script runs during server rendering.
- Do not enable a Cloudflare script rewriter (such as Rocket Loader) for the storefront unless you separately verify consent and event ordering. If adding a Content Security Policy, allow the configured vendors' script/frame/connect endpoints; do not add a blanket policy that blocks them.
- Check the consent banner by rejecting first (no advertising vendor requests), then accepting with configured IDs. Browser/ad-blocker restrictions may block vendor delivery even when the code is correct.

### Deployment acceptance checks

1. Confirm the build artifact contains `_worker.js/index.js`, its chunks, and `_routes.json` before deployment.
2. Open `/shop`, a real `/category/<slug>` and `/product/<slug>` directly and refresh; verify content, uploaded logo, prices and options appear.
3. Load `/manifest.webmanifest` and `/sitemap.xml`; both must return their real content rather than HTML or a fallback page.
4. Place one owner-authorized test order, confirm its receipt, and mark it as a test order in Admin; verify the amount, stock, order number and ownership. This writes real order/stock data, so only run with the owner's permission.
5. Verify login/recovery redirects and Admin settings saves, then check Meta/TikTok test events and GTM preview with the real configured IDs.

The configuration and local regression tests do not constitute a verified Cloudflare deployment. Cloudflare project access, runtime secrets, real tracking IDs and an authorized test order are still needed to complete the deployed checks.
## Storage folders

Two public buckets hold product media: `product-images` and `product-videos`. Both must be **Public** so shoppers can see the files; only admins can upload, replace or delete (storage policies).

## First admin

`/admin/setup` creates the first admin once and then locks itself. Only `deshikas24@gmail.com` can claim it (checked in the app and in the `claim_first_admin` database function).
