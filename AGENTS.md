<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Supabase client, server client, auth middleware and types live in src/lib/supabase (imported project, owner's own Supabase); original SQL migrations are kept for reference in docs/original-supabase/migrations.
- Catalog/settings queries use catalog-access: browser reads go directly to Supabase, SSR uses public server functions; shared Query keys keep grids consistent.
- Catalog routes share ProductCard, image fallback, and availability/BDT helpers; this preserves consistent product presentation across pages.
- Catalog seed rows live in a migration, never in page-load logic; this makes sample inventory repeatable without runtime writes.
- CartProvider persists validated product IDs and quantities, not product prices; catalog reads remain the display source of truth.
- Checkout uses a server function with verified optional bearer ownership and a service-role-only atomic SQL function for price, stock, idempotency and order/item writes; callers cannot set order owners or prices.
- Guest confirmation requires a browser-held receipt capability whose hash is stored on the order; confirmation never returns customer details.
- Admin product writes go straight from the browser Supabase client under admin-only RLS; product photos live in the public product-images bucket and are removed when replaced or the product is deleted.
- Page head tags come from `pageHead`/`catalogHead` in src/lib/seo.ts with self-referencing canonical and og:url on leaf routes only; keeps share previews and search snippets per page.
- /sitemap.xml is a server route driven by each route's required `staticData.sitemap` plus paginated public queries for active products and categories; new routes must declare a decision.
- Product options live in product_variants; cart lines key on product+option and place_store_order uses the option's stock/price when a product has options; keeps price and stock authoritative server-side.
- Reviews are inserted by signed-in customers as pending and shown only after admin approval (RLS-enforced); public reads go through a server function that omits user IDs.
- CMS page HTML is sanitized to a small tag allowlist in the admin editor before save and only admins can write pages (RLS); /page/$slug renders it as stored.
- Wishlists: guests in localStorage, merged into the RLS-owned wishlists table on sign-in; keeps saves without forcing login.
- Abandoned carts: signed-in carts are upserted (one row per user) from the browser under own-row RLS and marked recovered by an orders insert trigger; admins read all.
- Promo popup lives in site_settings 'promo' (public read, admin write); button links limited to same-site paths or https.
- Landing pages: ordered sections with JSON normalized by src/lib/landing.ts on admin and public render, so bad content never breaks a page; landing_reviews stay pending until approved; /landing/* uses MinimalFooter. Public SELECT policies never call has_role (anon can't run it).
- Social sign-in (Google/Facebook) returns to the public /login page, which forwards a signed-in user to /admin or /account; never redirect OAuth into a protected route.
- Page-wide sideways-scroll guard: overflow-x: clip, never hidden (hidden breaks the sticky header).
- Order money/test-order rules: pure src/lib/order-rules.ts (countsAsSale); admin dates: src/lib/dates.ts (Asia/Dhaka, dd/mm/yyyy); dashboard periods: resolveRange in src/lib/dashboard.ts, range in the URL. Keeps every number and date consistent.
- Consent answers live only in src/lib/consent.ts plus the head defaults script; src/lib/tracking.ts gates ad tags/server events on advertising and GA4 on analytics, so every tag follows one answer.
- Meta emits a fresh current PageView on advertising acceptance, never replays blocked shopping events, and preserves an existing fbq; this avoids missed visits and conflicting SDK queues.
- Meta CAPI/TikTok Events tokens live in the RLS-locked tracking_secrets table, read only by server functions with the service role; event values come from the database and share the browser event_id; browsers never see tokens.
- Store colours live only as tokens in src/styles.css (no admin colour override is rendered); storefront settings are saved field-by-field via saveStorefrontFields so Appearance and Homepage admin pages never overwrite each other.
- Best-seller ranking and review stats come from service-role-only SQL functions called in getProductStats (returns ids/averages only); keeps sales numbers private.
- Order alerts: settings in the admin-only notification_settings row (holds the admin email); the admin layout polls orders and notifies via public/admin-alerts-sw.js, which never caches or intercepts fetches.
- Per-person cached data uses query keys starting with account, wishlist or admin (see src/lib/private-queries.ts); AuthProvider drops them on sign-out or account switch so one person's data never shows for another.
- Favicon/footer copy are field-patched storefront settings; PNG uploads are validated and resized before upload.
- Password recovery is public and uses the single AuthProvider recovery event; normal password changes require the current password, and social sign-in checks public provider availability before redirecting.
- The promotional slider uses Embla for swipe and manual navigation with paused, reduced-motion-aware autoplay; this prevents touch gestures from opening banner links.
- Install banner and /manifest.webmanifest use the uploaded favicon (fallback public/icons); no storefront service worker, so caching stays unaffected.
- Public catalog/settings reads restrict active inventory and allowlisted keys; admins retain full role-gated reads.
- Pages CI opts into Nitro cloudflare-pages; Lovable keeps its pinned target, preserving both hosts.
- Orders are soft-deleted via orders.deleted_at (admin column grant + RLS); every admin/customer order read and best_selling filters deleted_at IS NULL, and hard DELETE is admin-only for binned rows; keeps removals reversible.
- Site address: `VITE_SITE_URL` → SITE_URL (seo.ts); robots.txt is a server route.
- First-admin email: admin-owner.ts and claim_first_admin SQL must match.
- Server public Supabase URL/key come from src/lib/supabase/public-env.ts (runtime vars, then build-time VITE_*); public reads spread READ_RETRY and CatalogError auto-retries; keeps first loads working on hosts with only build variables.
