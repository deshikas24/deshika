import { publicSupabaseKey, publicSupabaseUrl } from "@/lib/supabase/public-env";
import { createFileRoute } from "@tanstack/react-router";
import { buildWebManifest } from "@/lib/favicon";
import { normalizeStorefront, STOREFRONT_KEY } from "@/lib/site-settings";

export const Route = createFileRoute("/manifest.webmanifest")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        let faviconUrl: string | null = null;
        try {
          const url = publicSupabaseUrl();
          const key = publicSupabaseKey();
          if (url && key) {
            const { createClient } = await import("@supabase/supabase-js");
            const supabase = createClient(url, key, {
              auth: { persistSession: false, autoRefreshToken: false },
              global: {
                fetch: (input, init) => {
                  const headers = new Headers(input instanceof Request ? input.headers : undefined);
                  new Headers(init?.headers).forEach((value, name) => headers.set(name, value));
                  if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
                  headers.set("apikey", key);
                  return fetch(input, { ...init, headers });
                },
              },
            });
            const { data } = await supabase.from("site_settings").select("value").eq("key", STOREFRONT_KEY).maybeSingle();
            faviconUrl = normalizeStorefront(data?.value).faviconUrl;
          }
        } catch {
          faviconUrl = null;
        }
        return new Response(JSON.stringify(buildWebManifest(faviconUrl), null, 2), {
          headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        });
      },
    },
  },
});