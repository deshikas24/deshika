import { publicSupabaseKey, publicSupabaseUrl } from "@/lib/supabase/public-env";
import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import { sitemapPathForLocation, sitemapStaticPaths, sitemapXML, isSitemapRouteIncluded, type SitemapEntry } from "@/lib/sitemap";
import { SITE_URL } from "@/lib/seo";

const BASE_URL = SITE_URL;

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        const router = await getRouterInstance();
        const entries: SitemapEntry[] = sitemapStaticPaths(router).map((path) => ({ path }));

        const { createClient } = await import("@supabase/supabase-js");
        const key = publicSupabaseKey()!;
        const supabase = createClient(publicSupabaseUrl()!, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { fetch: (input, init) => {
            const headers = new Headers(init?.headers);
            // Opaque sb_ keys are not JWTs; send apikey without the default bearer.
            if (key.startsWith("sb_") && headers.get("Authorization") === "Bearer " + key) headers.delete("Authorization");
            headers.set("apikey", key);
            return fetch(input, { ...init, headers });
          } },
        });
        const pageSize = 1000;

        // Active products only, matching the product page's visibility filter.
        const productRouteId = "/product/$slug";
        if (isSitemapRouteIncluded(router.routesById[productRouteId])) {
          for (let offset = 0; ; ) {
            const { data, error } = await supabase.from("products").select("slug").eq("is_active", true).order("id").range(offset, offset + pageSize - 1);
            if (error) throw error;
            if (data.length === 0) break;
            for (const row of data) {
              const location = router.buildLocation({ to: "/product/$slug", params: { slug: row.slug }, search: () => ({}), hash: "" });
              const path = sitemapPathForLocation(router, location, productRouteId);
              if (path) entries.push({ path });
            }
            offset += data.length;
          }
        }

        const categoryRouteId = "/category/$slug";
        if (isSitemapRouteIncluded(router.routesById[categoryRouteId])) {
          for (let offset = 0; ; ) {
            const { data, error } = await supabase.from("categories").select("slug").order("id").range(offset, offset + pageSize - 1);
            if (error) throw error;
            if (data.length === 0) break;
            for (const row of data) {
              const location = router.buildLocation({ to: "/category/$slug", params: { slug: row.slug }, search: () => ({}), hash: "" });
              const path = sitemapPathForLocation(router, location, categoryRouteId);
              if (path) entries.push({ path });
            }
            offset += data.length;
          }
        }

        const pageRouteId = "/page/$slug";
        if (isSitemapRouteIncluded(router.routesById[pageRouteId])) {
          for (let offset = 0; ; ) {
            const { data, error } = await supabase.from("pages").select("slug").eq("is_published", true).order("id").range(offset, offset + pageSize - 1);
            if (error) throw error;
            if (data.length === 0) break;
            for (const row of data) {
              const location = router.buildLocation({ to: "/page/$slug", params: { slug: row.slug }, search: () => ({}), hash: "" });
              const path = sitemapPathForLocation(router, location, pageRouteId);
              if (path) entries.push({ path });
            }
            offset += data.length;
          }
        }

        if (entries.length === 0) {
          return new Response(
            'No pages are included in this sitemap. Check route decisions and ancestor exclusions. Setting "exclude-subtree" on the root excludes the entire site.',
            { status: 404, headers: { "Cache-Control": "no-store" } },
          );
        }
        return new Response(sitemapXML(BASE_URL, entries), {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
