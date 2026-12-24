# Deshika setup (new Supabase project)
- [x] Import the store code; connect the owner's new Supabase project.
- [x] Apply the full original database setup (22 tables, functions, access rules) without the old sample catalogue.
- [x] Create public product-images and product-videos buckets with admin-only uploads.
- [x] Rebrand everything to Deshika (দেশিকা); remove the old store's phone numbers and sample data.
- [x] First admin limited to deshikas24@gmail.com; admins land on /admin after login.
- [x] Cloudflare Pages build (bun run build:pages) and VITE_SITE_URL for the public address.
- [ ] Owner: create the admin at /admin/setup; set bKash/Nagad numbers and support phone in Admin.
- [ ] Owner: add the final site address (/login, /reset-password) to Supabase Auth redirect URLs; set VITE_SITE_URL.
- [ ] Domain: complete the connection when the owner sends the domain message.

# Meta tracking repair (prompt 61)
- [x] Inspect live CSP, configured Pixel/CAPI and consent behavior without relaxing permission; no CSP observed on Lovable, private CAPI token present and recent cart/checkout logs successful.
- [x] Repair post-acceptance PageView, preserve existing Pixel SDK and avoid marking blocked purchases as dispatched; 15 tracking tests pass and local consent PageView observed.
- [x] Check live Cloudflare store (the old store's Pages address): no CSP header; consent loads Pixel, but Meta refuses Pixel 1815155649079079 on this domain due to traffic permissions, so no events are sent.
- [ ] Owner: allow the old store's Pages address in Meta Events Manager → Pixel settings → Traffic permissions; then re-verify PageView/Purchase receipt with a safe authorized test order.

# Cloudflare Pages server deployment (prompt 48)
- [x] Add an opt-in Cloudflare Pages server build without changing Lovable publishing.
- [x] Document build output, private server credentials, authentication redirects and deployment checks in SUPABASE-HOSTING.md.
- [x] Verify local catalog/category direct loads and refresh, real-cart checkout entry, and tracking consent/script loading; 171 tests pass.
- [ ] Verify generated Pages artifacts and the deployed store: needs external Cloudflare deployment/runtime secrets, real tracking IDs and permission for a test order; no order submitted.

# External Supabase hosting (prompt 45)
- [x] Move browser catalog and public settings reads directly to Supabase; preserve server rendering.
- [x] Support the public VITE_SUPABASE_ANON_KEY alias and document existing public/admin access rules.
- [x] Verify browser reads (two active products, five categories, uploaded logo) and regression tests.
- [ ] Static-only deployment of the entire app: blocked by the required TanStack Start framework and secure server-only checkout, tracking, and sales statistics.

# Storefront alignment
- [x] Verify reported mobile hook error and storefront interactions (hook already imports React; builds pass).
- [x] Clean footer, add support launcher and product contact actions.
- [x] Add admin favicon and editable footer description.
- [x] Check Google provider and password recovery; add safe provider fallback and public recovery pages.
- [x] Verify public flows and preserve checkout/order notifications.
- [ ] Enable Google: owner must enter Google OAuth client ID/secret in external Supabase; allow /login and /reset-password redirects for both site origins.
- [ ] Verify real password recovery, password changes, account switching and admin favicon saves: external Supabase has no available signed-in test session or recovery mailbox.

# Product catalog
- [x] Seed three categories and eight sample products.
- [x] Build shared catalog data, cards, shop, category, and product pages.
- [x] Replace homepage placeholders and link the shop in navigation.
- [x] Test catalog rules and verify desktop/mobile catalog flows.

# Cart and checkout
- [x] Create secure atomic orders and order items storage.
- [x] Build persistent cart, product actions and header item count.
- [x] Build Cash on Delivery checkout and private order confirmation.
- [x] Test cart and checkout rules and verify the full guest ordering flow.
- [ ] Verify signed-in order ownership end-to-end: external Supabase provides no managed testing session.
# Admin product management
- [x] Public product photo folder with admin-only upload/delete.
- [x] Products table, add and edit pages with validation and toasts.
- [ ] Verify add/edit/delete as a signed-in admin: external Supabase provides no testing session.
# Shipping and manual payments
- [x] Delivery area charges, bKash/Nagad with Transaction ID, admin Shipping page, order view.
- [ ] Verify Shipping page save as admin: no testing session for external Supabase.
# Customer account
- [x] Account area: dashboard, my orders, order details, profile settings; header account link.
- [ ] Verify signed in: no testing session for external Supabase.
# SEO
- [x] Per-page titles, descriptions, Open Graph, canonical; product and organization schema.
- [x] Dynamic sitemap, robots.txt sitemap line, admin SEO page, product SEO fields.
- [ ] Verify saving SEO settings and product SEO fields as admin: no testing session for external Supabase.
# Variants, reviews, pages
- [x] Size/colour options with own stock and price; picker on product page; cart and checkout respect options.
- [x] Reviews with approval in admin; average rating on product page.
- [x] Admin Pages editor, /page/:slug, footer links, sitemap.
- [ ] Verify admin saves and signed-in reviews: no testing session for external Supabase.
# Phase 2: wishlist and marketing
- [x] Wishlist (table, heart toggles, /account/wishlist, guest localStorage)
- [x] Flash sale end time + countdown
- [x] Promo popup settings + popup
- [x] Abandoned carts table + admin page
- [ ] Verify signed-in wishlist, abandoned carts and admin popup/flash sale saves: no testing session for external Supabase.
# Contact, returns, landing pages
- [x] Contact page + admin Messages; return requests on delivered orders + admin Returns.
- [x] Landing page builder (hero, text, product grid, benefits) with reorder, /landing/:slug.
- [ ] Verify admin Messages/Returns/Landing editor and customer return request signed in: no testing session for external Supabase.
# Homepage and product page redesign
- [x] Round pastel category icons, Top Picks title; product page Buy Now, video, features, FAQ, related products; admin fields.
- [ ] Verify admin saving video/features/FAQ: no testing session for external Supabase.
# Auth screens, dashboard, campaign landing pages
- [x] Gradient login/register with Google and Facebook buttons.
- [x] Dashboard trend percentages, 7/30-day sales line chart, out-of-stock and low-stock cards.
- [x] Landing page Customer Reviews and Shop Now sections, campaign layout button, slim footer.
- [ ] Turn on Google/Facebook in Supabase dashboard (user action); verify admin dashboard and landing editor signed in: no testing session for external Supabase.
# Fonts, support widget, categories, product images
- [x] Plus Jakarta Sans + Hind Siliguri fonts; header blur/shadow on scroll; 4-item phone bar.
- [x] Support speed-dial (WhatsApp, Messenger, Call) with Admin → Support Contacts.
- [x] Admin Categories (icon, order, active, homepage switch); swipeable homepage category row.
- [x] Up to 5 product images with drag-drop, reorder, delete, primary; zoom on hover.
- [ ] Verify admin saves: no testing session for external Supabase.
# Payment methods
- [x] Admin Payment Methods: COD/bKash/Nagad on-off, notes, Personal/Merchant, bKash fee %, delivery charges; checkout shows only enabled methods, copy button, sender number check; server enforces.
- [ ] Next from note: incomplete checkouts with Call/WhatsApp, order tracking page, cart reminder emails (needs a sending domain).
- [ ] Verify admin save signed in: no testing session for external Supabase.
# Catalog & SEO cleanup (Phase 1)
- [x] 5 new categories; chopper renamed + Kitchen Accessories; power bank renamed + Gadgets + Bangla text; new SEO description and shop heading; return box on delivered orders.
# Storefront mobile & premium polish (Phase 2)
- [ ] Waiting for the go-ahead (not yet started) (support button, cart page, header, category circles, top picks, footer, CMS pages, product delivery card, shop sorting).
# Admin dashboard accuracy (Phase 3)
- [x] Test-order switch + TEST badge + All/Real/Test filter; test/cancelled/returned left out of all dashboard numbers.
- [x] Delivered sales and Pending sales cards; Returned status; Incomplete link; CZ-1001 order numbers; dd/mm/yyyy Dhaka dates.
- [ ] Verify signed in as admin: no testing session for external Supabase.
# Landing Page Builder v2 (Phase 4)
- [ ] Waiting for the go-ahead after Phase 3 review.
# Marketing tracking (Phase 6)
- [x] Admin tracking settings (Meta, CAPI, TikTok, Events API, GTM, GA4, custom scripts, switches, status badges), consent banner modes, privacy page.
- [x] Browser events + GTM dataLayer; server Purchase/InitiateCheckout/AddToCart to Meta and TikTok with shared event_id, hashed phone; test button, events log, Tracking check page.
- [ ] Lead event: helper ready, waiting for the landing-page order form (Phase 4).
- [ ] Real Pixel/Container/Measurement IDs, access tokens and test codes from the user; verify receipt in Meta/TikTok Test events.
# Easy signup, guest checkout, incomplete orders (Phase 5)
- [ ] Waiting for the go-ahead.

# Premium storefront redesign (prompt 39)
- [x] New navy/royal/orange tokens, Inter + Hind Siliguri, old #270FDD removed
- [x] Admin-editable 3-line announcement bar
- [x] Sticky glass header: logo + tagline, pill search, labelled icons, sub-menu with Categories dropdown, mobile menu
- [x] Split hero with trust badges; banner text/link/images in Admin → Homepage
- [ ] Verify admin saves on Appearance/Homepage: no signed-in admin session for external Supabase

# Category slider, Help Center, install banner (prompt 42)
- [x] Category circles: one clean white style with round border; auto-slide plus touch/mouse drag.
- [x] Help Center button opens upward into coloured Call, WhatsApp and Facebook buttons; icon turns into ×.
- [x] "the original store App" install banner with Install and × (hidden 14 days after dismiss, hidden once installed).
