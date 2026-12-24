import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { SiteHeader } from "../components/SiteHeader";
import { AuthProvider } from "../lib/auth";
import { CartProvider } from '../lib/cart';
import { SiteFooter, MinimalFooter } from "../components/SiteFooter";
import { Toaster } from "../components/ui/sonner";
import { MobileBottomNav } from "../components/MobileBottomNav";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { landingQuery, pagesQuery, storefrontQuery } from "../lib/catalog.queries";
import { normalizeLandingSettings } from "../lib/landing";
import { TrackingManager } from "../components/TrackingManager";
import { CONSENT_DEFAULTS_SCRIPT } from "../lib/consent-defaults";
import { WishlistProvider } from "../lib/wishlist";
import { CartTracker } from "../components/CartTracker";
import { PromoPopup } from "../components/PromoPopup";
import { SupportLauncher } from "../components/SupportLauncher";
import { InstallAppBanner } from "../components/InstallAppBanner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Deshika" },
      { name: "description", content: "Deshika (দেশিকা) — online store for Bangladesh." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#FFFFFF" },
      { property: "og:site_name", content: "Deshika" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" },
      { rel: "stylesheet", href: "https://fonts.maateen.me/kalpurush/font.css" },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/icon-192.png" },
    ],
    scripts: [{ children: CONSENT_DEFAULTS_SCRIPT }],
  }),
  loader: async ({ context }) => {
    const results = await Promise.allSettled([context.queryClient.ensureQueryData(storefrontQuery), context.queryClient.ensureQueryData(pagesQuery)]);
    const storefront = results[0];
    return { faviconUrl: storefront?.status === "fulfilled" ? storefront.value.faviconUrl : null };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { faviconUrl } = Route.useLoaderData();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const isLanding = path.startsWith("/landing/");
  const landingSlug = isLanding ? path.slice("/landing/".length).split("/")[0] ?? "" : "";
  const showBottomNav = !path.startsWith("/admin") && !path.startsWith("/checkout") && !isLanding;
  const isAdminPanel = path.startsWith("/admin") && !path.startsWith("/admin/login") && !path.startsWith("/admin/setup");

  return (
    <QueryClientProvider client={queryClient}>
      <StoreFavicon />
      <AuthProvider>
        <CartProvider>
        <WishlistProvider>
        <CartTracker />
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        {isAdminPanel ? <Outlet /> : (
        <StorefrontShell isLanding={isLanding} landingSlug={landingSlug} showBottomNav={showBottomNav} faviconUrl={faviconUrl}>
          <Outlet />
        </StorefrontShell>
        )}
        {showBottomNav && <MobileBottomNav />}
        {!path.startsWith("/admin") && <TrackingManager />}
        {!path.startsWith("/admin") && !path.startsWith("/checkout") && !isLanding && <PromoPopup />}
        {!path.startsWith("/admin") && !path.startsWith("/checkout") && <SupportLauncher />}
        <Toaster richColors position="top-center" />
        </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function StorefrontShell({ isLanding, landingSlug, showBottomNav, faviconUrl, children }: {
  isLanding: boolean; landingSlug: string; showBottomNav: boolean; faviconUrl: string | null; children: ReactNode;
}) {
  const { data: landing } = useQuery({ ...landingQuery(landingSlug), enabled: isLanding && Boolean(landingSlug) });
  const landingSettings = isLanding && landing ? normalizeLandingSettings(landing.settings_json) : null;
  const showHeader = !landingSettings || landingSettings.showHeader;
  const showFooter = !landingSettings || landingSettings.showFooter;
  return (
    <div className={`flex min-h-screen flex-col ${showBottomNav ? "pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0" : ""}`}>
      {!isLanding && <InstallAppBanner initialIcon={faviconUrl} />}
      {showHeader && <SiteHeader />}
      <main className="flex-1">{children}</main>
      {showFooter && (isLanding ? <MinimalFooter /> : <SiteFooter />)}
    </div>
  );
}

function StoreFavicon() {
  const { data } = useQuery(storefrontQuery);
  const path = useRouterState({ select: (r) => r.location.pathname });
  useEffect(() => {
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (icon) {
      icon.href = data?.faviconUrl ?? '/favicon.ico';
      icon.type = data?.faviconUrl ? 'image/png' : 'image/x-icon';
    }
    const touch = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (touch) {
      touch.href = data?.faviconUrl ?? '/icons/icon-192.png';
    }
  }, [data?.faviconUrl, path]);
  return null;
}
