import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/lib/seo";

/** robots.txt is served from code so its sitemap line always uses the store's own address. */
export const Route = createFileRoute("/robots.txt")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () =>
        new Response(`User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, {
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
        }),
    },
  },
});
