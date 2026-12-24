import { pageHead } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { trackingQuery } from "@/lib/catalog.queries";
import { DEFAULT_TRACKING, SCRIPT_MAX, TRACKING_KEY, isGa4Id, isGtmId, isPixelId, isTiktokPixelId, type ConsentMode, type TrackingSettings } from "@/lib/tracking-settings";
import { getTrackingSecretStatus, saveTrackingSecrets, sendTrackingTest } from "@/lib/tracking.functions";
import { inputCls } from "@/components/AuthCard";
import { Switch } from "@/components/ui/switch";
import { EventLog, StatusBadge, type LogRow } from "@/components/admin/TrackingBits";

export const Route = createFileRoute("/admin/tracking")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/tracking", title: "Tracking settings — Comfort Z Admin", description: "Manage tracking settings for your Comfort Z store.", noindex: true }), component: TrackingPage });

type Secrets = { meta_capi_token: string; meta_test_code: string; tiktok_api_token: string; tiktok_test_code: string };
const EMPTY_SECRETS: Secrets = { meta_capi_token: "", meta_test_code: "", tiktok_api_token: "", tiktok_test_code: "" };

function Card({ title, badge, toggle, children }: { title: string; badge: ReactNode; toggle?: ReactNode; children: ReactNode }) {
  return <section className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
    <div className="flex flex-wrap items-center gap-3"><h2 className="font-bold">{title}</h2>{badge}<span className="ml-auto">{toggle}</span></div>
    {children}
  </section>;
}
function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return <div><label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>{children}{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}</div>;
}

export const logQuery = { queryKey: ["admin", "tracking-log"], queryFn: async () => {
  const { data, error } = await supabase.from("tracking_event_log").select("id, provider, event_name, ok, status_code, message, is_test, created_at").order("created_at", { ascending: false }).limit(200);
  if (error) throw error; return data as LogRow[];
} };

function TrackingPage() {
  const { data } = useQuery(trackingQuery);
  const qc = useQueryClient();
  const getStatus = useServerFn(getTrackingSecretStatus);
  const saveSecrets = useServerFn(saveTrackingSecrets);
  const testFn = useServerFn(sendTrackingTest);
  const status = useQuery({ queryKey: ["admin", "tracking-secrets"], queryFn: () => getStatus() });
  const log = useQuery(logQuery);
  const [f, setF] = useState<TrackingSettings>(DEFAULT_TRACKING);
  const [sec, setSec] = useState<Secrets>(EMPTY_SECRETS);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF(data); }, [data]);
  const set = <K extends keyof TrackingSettings>(k: K, v: TrackingSettings[K]) => setF((p) => ({ ...p, [k]: v }));
  const st = status.data;

  const removeSecret = useMutation({
    mutationFn: (key: keyof Secrets) => saveSecrets({ data: { [key]: "" } }),
    onSuccess: () => { toast.success("Removed."); void status.refetch(); },
    onError: () => toast.error("Couldn't remove it."),
  });
  const test = useMutation({
    mutationFn: (provider: "meta" | "tiktok") => testFn({ data: { provider, url: window.location.origin + "/" } }),
    onSuccess: (r) => { (r.ok ? toast.success : toast.error)(r.message); void qc.invalidateQueries({ queryKey: logQuery.queryKey }); },
    onError: () => toast.error("The test couldn't be sent."),
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const v = { ...f, metaPixelId: f.metaPixelId.trim(), ga4Id: f.ga4Id.trim().toUpperCase(), gtmId: f.gtmId.trim().toUpperCase(), tiktokPixelId: f.tiktokPixelId.trim().toUpperCase() };
    if (v.metaPixelId && !isPixelId(v.metaPixelId)) return toast.error("Meta Pixel ID should be numbers only, like 123456789012345.");
    if (v.ga4Id && !isGa4Id(v.ga4Id)) return toast.error("GA4 Measurement ID should look like G-ABC123XYZ.");
    if (v.gtmId && !isGtmId(v.gtmId)) return toast.error("Google Tag Manager ID should look like GTM-ABC1234.");
    if (v.tiktokPixelId && !isTiktokPixelId(v.tiktokPixelId)) return toast.error("TikTok Pixel ID should be letters and numbers, like C4ABCDEF1234567890.");
    if (v.headScript.length > SCRIPT_MAX || v.bodyScript.length > SCRIPT_MAX) return toast.error("Custom scripts are too long.");
    setBusy(true);
    try {
      const { error } = await supabase.from("site_settings").upsert({ key: TRACKING_KEY, value: v });
      if (error) throw new Error("settings");
      const changed = Object.fromEntries(Object.entries(sec).filter(([, x]) => x.trim()).map(([k, x]) => [k, x.trim()]));
      if (Object.keys(changed).length) await saveSecrets({ data: changed });
      setSec(EMPTY_SECRETS);
      await Promise.all([qc.invalidateQueries({ queryKey: trackingQuery.queryKey }), status.refetch()]);
      toast.success("Tracking settings saved.");
    } catch (err) {
      toast.error(err instanceof Error && err.message !== "settings" ? err.message : "Couldn't save tracking settings.");
    } finally { setBusy(false); }
    return undefined;
  }

  const secretInput = (key: keyof Secrets, label: string, saved: boolean | undefined, hint: string) => <Field id={key} label={label} hint={hint}>
    <div className="flex gap-2">
      <input id={key} type="password" autoComplete="off" value={sec[key]} onChange={(e) => setSec((p) => ({ ...p, [key]: e.target.value }))} placeholder={saved ? "Saved — type to replace" : "Paste here"} className={inputCls} />
      {saved && <button type="button" onClick={() => removeSecret.mutate(key)} className="shrink-0 rounded-lg border px-3 text-sm font-semibold text-destructive hover:bg-destructive/10">Remove</button>}
    </div>
  </Field>;

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold text-brand-deep">Tracking settings</h1><p className="text-sm text-muted-foreground">Each tool loads on your shop only when its ID is filled in and its switch is on.</p></div>
        <Link to="/admin/tracking-check" className="text-sm font-semibold text-brand-deep underline">Open tracking check</Link>
      </div>

      <Card title="Cookie / privacy banner" badge={<StatusBadge ok on label={f.consentMode === "off" ? "Banner off" : "Banner on"} />}>
        <Field id="consent" label="Who is asked for permission?" hint="Until a visitor accepts, ad tools (Meta, TikTok, Tag Manager, custom scripts) and server events stay off for anyone who is asked.">
          <select id="consent" value={f.consentMode} onChange={(e) => set("consentMode", e.target.value as ConsentMode)} className={inputCls}>
            <option value="everyone">Every visitor (ask everyone before any marketing tracking)</option>
            <option value="required">Only visitors from the EU/EEA, UK, Switzerland and Canada</option>
            <option value="off">Nobody (no banner — tools stay off for EU/EEA, UK, Swiss and Canadian visitors)</option>
          </select>
        </Field>
        <p className="text-xs text-muted-foreground">The banner links to your <Link to="/privacy" className="underline">Privacy policy</Link>. Visitors can change their choice from “Cookie settings” in the footer.</p>
      </Card>

      <Card title="Meta (Facebook) Pixel" badge={<StatusBadge ok={!!f.metaPixelId} on={f.metaEnabled} />} toggle={<Switch checked={f.metaEnabled} onCheckedChange={(v) => set("metaEnabled", v)} aria-label="Meta Pixel on" />}>
        <Field id="pixel" label="Meta Pixel ID"><input id="pixel" inputMode="numeric" value={f.metaPixelId} onChange={(e) => set("metaPixelId", e.target.value)} placeholder="123456789012345" className={inputCls} /></Field>
        <div className="space-y-4 rounded-lg border bg-background p-4">
          <div className="flex flex-wrap items-center gap-3"><b className="text-sm">Conversions API (server-side)</b><StatusBadge ok={!!st?.metaToken && !!f.metaPixelId} on={f.metaServerEnabled} /><span className="ml-auto"><Switch checked={f.metaServerEnabled} onCheckedChange={(v) => set("metaServerEnabled", v)} aria-label="Meta Conversions API on" /></span></div>
          {secretInput("meta_capi_token", "Conversions API access token", st?.metaToken, "Kept on the server only. Events Manager → your dataset → Settings → Generate access token.")}
          {secretInput("meta_test_code", "Test event code (optional)", st?.metaTestCode, "Used only by the “Send test event” button. Events Manager → Test events, e.g. TEST12345.")}
          <button type="button" disabled={test.isPending} onClick={() => test.mutate("meta")} className="min-h-10 rounded-full border px-4 text-sm font-semibold hover:bg-muted disabled:opacity-60">{test.isPending && test.variables === "meta" ? "Sending…" : "Send test event to Meta"}</button>
        </div>
      </Card>

      <Card title="TikTok Pixel" badge={<StatusBadge ok={!!f.tiktokPixelId} on={f.tiktokEnabled} />} toggle={<Switch checked={f.tiktokEnabled} onCheckedChange={(v) => set("tiktokEnabled", v)} aria-label="TikTok Pixel on" />}>
        <Field id="tt" label="TikTok Pixel ID"><input id="tt" value={f.tiktokPixelId} onChange={(e) => set("tiktokPixelId", e.target.value)} placeholder="C4ABCDEF1234567890" className={inputCls} /></Field>
        <div className="space-y-4 rounded-lg border bg-background p-4">
          <div className="flex flex-wrap items-center gap-3"><b className="text-sm">Events API (server-side)</b><StatusBadge ok={!!st?.tiktokToken && !!f.tiktokPixelId} on={f.tiktokServerEnabled} /><span className="ml-auto"><Switch checked={f.tiktokServerEnabled} onCheckedChange={(v) => set("tiktokServerEnabled", v)} aria-label="TikTok Events API on" /></span></div>
          {secretInput("tiktok_api_token", "Events API access token", st?.tiktokToken, "Kept on the server only. TikTok Events Manager → your pixel → Settings → Generate access token.")}
          {secretInput("tiktok_test_code", "Test event code (optional)", st?.tiktokTestCode, "Used only by the “Send test event” button. TikTok Events Manager → Test events.")}
          <button type="button" disabled={test.isPending} onClick={() => test.mutate("tiktok")} className="min-h-10 rounded-full border px-4 text-sm font-semibold hover:bg-muted disabled:opacity-60">{test.isPending && test.variables === "tiktok" ? "Sending…" : "Send test event to TikTok"}</button>
        </div>
      </Card>

      <Card title="Google Tag Manager" badge={<StatusBadge ok={!!f.gtmId} on={f.gtmEnabled} />} toggle={<Switch checked={f.gtmEnabled} onCheckedChange={(v) => set("gtmEnabled", v)} aria-label="Google Tag Manager on" />}>
        <Field id="gtm" label="Container ID" hint="Shop events are pushed to the dataLayer as view_item, add_to_cart, begin_checkout, purchase and generate_lead (GA4 e-commerce format)."><input id="gtm" value={f.gtmId} onChange={(e) => set("gtmId", e.target.value)} placeholder="GTM-XXXXXXX" className={inputCls} /></Field>
      </Card>

      <Card title="Google Analytics 4" badge={<StatusBadge ok={!!f.ga4Id} on={f.ga4Enabled} />} toggle={<Switch checked={f.ga4Enabled} onCheckedChange={(v) => set("ga4Enabled", v)} aria-label="Google Analytics on" />}>
        <Field id="ga" label="Measurement ID" hint="If GA4 is already set up inside Tag Manager, leave this empty to avoid counting twice."><input id="ga" value={f.ga4Id} onChange={(e) => set("ga4Id", e.target.value)} placeholder="G-XXXXXXXXXX" className={inputCls} /></Field>
      </Card>

      <Card title="Custom scripts" badge={<StatusBadge ok={!!(f.headScript.trim() || f.bodyScript.trim())} on={f.customEnabled} />} toggle={<Switch checked={f.customEnabled} onCheckedChange={(v) => set("customEnabled", v)} aria-label="Custom scripts on" />}>
        <p className="text-xs text-muted-foreground">Only paste code from a service you trust — it runs on every shop page. It loads after the visitor allows advertising.</p>
        <Field id="hs" label="Header script"><textarea id="hs" rows={4} value={f.headScript} onChange={(e) => set("headScript", e.target.value)} placeholder="<script>…</script>" className={`${inputCls} font-mono text-xs`} /></Field>
        <Field id="bs" label="Body script"><textarea id="bs" rows={4} value={f.bodyScript} onChange={(e) => set("bodyScript", e.target.value)} placeholder="<script>…</script>" className={`${inputCls} font-mono text-xs`} /></Field>
      </Card>

      <button type="submit" disabled={busy} className="rounded-full bg-gradient-brand px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Save tracking settings"}</button>

      <section className="rounded-xl border bg-card shadow-sm">
        <h2 className="border-b p-4 font-bold">Recent server events</h2>
        <EventLog rows={(log.data ?? []).slice(0, 20)} loading={log.isLoading} />
      </section>
    </form>
  );
}
