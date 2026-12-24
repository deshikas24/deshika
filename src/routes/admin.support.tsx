import { pageHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { inputCls } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { supportQuery } from "@/lib/catalog.queries";
import { DEFAULT_SUPPORT, SUPPORT_KEY, normalizeSupport, type SupportSettings } from "@/lib/support";

export const Route = createFileRoute("/admin/support")({ staticData: { sitemap: false },
  head: () => pageHead({ path: "/admin/support", title: "Support contacts — Comfort Z Admin", description: "Manage support contacts for your Comfort Z store.", noindex: true }),
  component: SupportPage,
});

function SupportPage() {
  const qc = useQueryClient();
  const { data } = useQuery(supportQuery);
  const [form, setForm] = useState<SupportSettings>(DEFAULT_SUPPORT);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm(data); }, [data]);

  async function save(e: FormEvent) {
    e.preventDefault();
    const value = normalizeSupport(form);
    for (const [k, label] of [["instagramUrl", "Instagram"], ["youtubeUrl", "YouTube"], ["tiktokUrl", "TikTok"]] as const)
      if (form[k].trim() && !value[k]) return void toast.error(`Use a https ${label} link.`);
    if (form.phone.trim() && !value.phone) return void toast.error("Phone number looks wrong.");
    if (form.whatsapp.trim() && !value.whatsapp) return void toast.error("WhatsApp number looks wrong.");
    if (form.facebookUrl.trim() && !value.facebookUrl) return void toast.error("Use a https facebook.com or m.me link.");
    setBusy(true);
    const { error } = await supabase.from("site_settings").upsert({ key: SUPPORT_KEY, value });
    setBusy(false);
    if (error) return void toast.error("Couldn't save. Please try again.");
    toast.success("Support contacts saved");
    await qc.invalidateQueries({ queryKey: supportQuery.queryKey });
  }

  const f = (k: keyof SupportSettings, label: string, ph: string, hint: string) => (
    <label className="block text-sm font-semibold">{label}
      <input className={`${inputCls} mt-1`} value={form[k]} placeholder={ph} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
      <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>
    </label>
  );

  return (
    <div className="max-w-xl space-y-6">
      <div><h1 className="text-2xl font-extrabold text-brand-deep">Support Contacts</h1>
        <p className="text-sm text-muted-foreground">WhatsApp shows as the green chat button at the bottom-right; the phone, WhatsApp and social links also show in the footer. Leave a box empty to hide it.</p></div>
      <form onSubmit={save} className="space-y-5 rounded-xl border bg-card p-5 shadow-sm">
        {f("whatsapp", "WhatsApp number", "01XXXXXXXXX", "Bangladesh numbers starting with 01 work as they are.")}
        {f("facebookUrl", "Facebook page / Messenger link", "https://m.me/yourpage", "Must start with https://")}
        {f("phone", "Phone number for calls", "01XXXXXXXXX", "Shoppers on phones can tap to call.")}
        {f("instagramUrl", "Instagram link", "https://instagram.com/yourpage", "Must start with https://")}
        {f("youtubeUrl", "YouTube link", "https://youtube.com/@yourchannel", "Must start with https://")}
        {f("tiktokUrl", "TikTok link", "https://tiktok.com/@yourpage", "Must start with https://")}
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
      </form>
    </div>
  );
}
