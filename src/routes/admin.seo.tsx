import { pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { seoQuery } from "@/lib/catalog.queries";
import { DEFAULT_SEO, SEO_DESCRIPTION_MAX, SEO_KEY, SEO_TITLE_MAX, SITE_URL } from "@/lib/seo";
import { inputCls } from "@/components/AuthCard";

export const Route = createFileRoute("/admin/seo")({
  staticData: { sitemap: false },
  head: () => pageHead({ path: "/admin/seo", title: "Search settings — Deshika Admin", description: "Manage search settings for your Deshika store.", noindex: true }),
  component: SeoPage,
});

function SeoPage() {
  const { data } = useQuery(seoQuery);
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setTitle(data?.homeTitle ?? ""); setDescription(data?.homeDescription ?? ""); }, [data]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const t = title.trim(), d = description.trim();
    if (t.length > SEO_TITLE_MAX) return toast.error(`Keep the title under ${SEO_TITLE_MAX} characters.`);
    if (d.length > SEO_DESCRIPTION_MAX) return toast.error(`Keep the description under ${SEO_DESCRIPTION_MAX} characters.`);
    setBusy(true);
    const { error } = await supabase.from("site_settings").upsert({ key: SEO_KEY, value: { homeTitle: t, homeDescription: d } });
    setBusy(false);
    if (error) return toast.error("Couldn't save SEO settings.");
    await qc.invalidateQueries({ queryKey: seoQuery.queryKey });
    toast.success("SEO settings saved.");
    return undefined;
  }

  return (
    <form onSubmit={onSubmit} className="max-w-2xl space-y-6">
      <div><h1 className="text-2xl font-extrabold text-brand-deep">SEO settings</h1><p className="text-sm text-muted-foreground">How your homepage appears on Google and when shared on Facebook or WhatsApp. Leave a box empty to use the default.</p></div>
      <div className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
        <div>
          <label htmlFor="seo-title" className="mb-1 flex justify-between text-sm font-semibold">Homepage title<span className="font-normal text-muted-foreground">{title.length}/{SEO_TITLE_MAX}</span></label>
          <input id="seo-title" value={title} maxLength={SEO_TITLE_MAX} onChange={(e) => setTitle(e.target.value)} placeholder={DEFAULT_SEO.homeTitle} className={inputCls} />
        </div>
        <div>
          <label htmlFor="seo-desc" className="mb-1 flex justify-between text-sm font-semibold">Homepage meta description<span className="font-normal text-muted-foreground">{description.length}/{SEO_DESCRIPTION_MAX}</span></label>
          <textarea id="seo-desc" rows={4} value={description} maxLength={SEO_DESCRIPTION_MAX} onChange={(e) => setDescription(e.target.value)} placeholder={DEFAULT_SEO.homeDescription} className={inputCls} />
        </div>
        <div className="rounded-lg border bg-background p-4">
          <p className="text-xs text-muted-foreground">Google preview</p>
          <p className="mt-1 truncate text-lg text-brand-deep">{title.trim() || DEFAULT_SEO.homeTitle}</p>
          <p className="text-xs text-muted-foreground">{SITE_URL.replace(/^https?:\/\//, "")}</p>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{description.trim() || DEFAULT_SEO.homeDescription}</p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Product pages use their own SEO title and description from the product form. Google can take a few days to show changes.</p>
      <button type="submit" disabled={busy} className="rounded-full bg-gradient-brand px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Save SEO settings"}</button>
    </form>
  );
}
