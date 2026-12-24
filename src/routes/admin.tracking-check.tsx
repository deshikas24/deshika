import { pageHead } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { trackingQuery } from "@/lib/catalog.queries";
import { activeTags } from "@/lib/tracking-settings";
import { getTrackingSecretStatus } from "@/lib/tracking.functions";
import { formatDateTime } from "@/lib/dates";
import { StatusBadge, type LogRow } from "@/components/admin/TrackingBits";
import { logQuery } from "./admin.tracking";

export const Route = createFileRoute("/admin/tracking-check")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/tracking-check", title: "Tracking check — Comfort Z Admin", description: "Manage tracking check for your Comfort Z store.", noindex: true }), component: TrackingCheck });

const DAY = 86_400_000;

function serverHealth(rows: LogRow[], provider: "meta" | "tiktok") {
  const mine = rows.filter((r) => r.provider === provider && !r.is_test);
  const recent = mine.filter((r) => Date.now() - new Date(r.created_at).getTime() < DAY);
  return { last: mine[0], ok24: recent.filter((r) => r.ok).length, failed24: recent.filter((r) => !r.ok).length, lastTest: rows.find((r) => r.provider === provider && r.is_test) };
}

function TrackingCheck() {
  const { data: s } = useQuery(trackingQuery);
  const getStatus = useServerFn(getTrackingSecretStatus);
  const sec = useQuery({ queryKey: ["admin", "tracking-secrets"], queryFn: () => getStatus() });
  const log = useQuery(logQuery);
  const rows = log.data ?? [];
  const tags = s ? activeTags(s) : null;
  const browserNote = "Loads in visitors' browsers once they allow it. Check receipt in the provider's own Test events / DebugView.";

  const items = [
    { name: "Meta Pixel (browser)", configured: !!s?.metaPixelId, on: !!s?.metaEnabled, note: browserNote },
    { name: "Meta Conversions API (server)", configured: !!s?.metaPixelId && !!sec.data?.metaToken, on: !!s?.metaServerEnabled, server: serverHealth(rows, "meta") },
    { name: "TikTok Pixel (browser)", configured: !!s?.tiktokPixelId, on: !!s?.tiktokEnabled, note: browserNote },
    { name: "TikTok Events API (server)", configured: !!s?.tiktokPixelId && !!sec.data?.tiktokToken, on: !!s?.tiktokServerEnabled, server: serverHealth(rows, "tiktok") },
    { name: "Google Tag Manager", configured: !!s?.gtmId, on: !!s?.gtmEnabled, note: "Use Tag Manager's Preview mode to see the dataLayer events." },
    { name: "Google Analytics 4", configured: !!s?.ga4Id, on: !!s?.ga4Enabled, note: "Use GA4 → Admin → DebugView or Realtime." },
    { name: "Custom scripts", configured: !!tags?.custom || !!(s?.headScript || s?.bodyScript), on: !!s?.customEnabled, note: "Runs after a visitor allows advertising." },
  ];

  return <div className="max-w-3xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-extrabold text-brand-deep">Tracking check</h1><p className="text-sm text-muted-foreground">Server events are checked here from their delivery log. Browser tags can only be confirmed in each provider's dashboard.</p></div>
      <Link to="/admin/tracking" className="text-sm font-semibold text-brand-deep underline">Tracking settings</Link>
    </div>
    <ul className="divide-y rounded-xl border bg-card shadow-sm">
      {items.map((i) => <li key={i.name} className="space-y-1.5 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2"><b>{i.name}</b><StatusBadge ok={i.configured} on={i.on} /></div>
        {"server" in i && i.server ? (i.configured && i.on ? <p className="text-muted-foreground">
          {i.server.last ? <>Last real event: <b className="text-foreground">{i.server.last.event_name}</b> at {formatDateTime(i.server.last.created_at)} — {i.server.last.ok ? <span className="font-semibold text-success">accepted</span> : <span className="font-semibold text-destructive">failed</span>}. Last 24 hours: {i.server.ok24} accepted, {i.server.failed24} failed.</> : "No real events received yet."}
          {i.server.lastTest && <> Last test: {i.server.lastTest.ok ? "accepted" : "failed"} at {formatDateTime(i.server.lastTest.created_at)}.</>}
        </p> : <p className="text-muted-foreground">Add the ID and access token and turn it on in Tracking settings.</p>) : <p className="text-muted-foreground">{i.note}</p>}
      </li>)}
    </ul>
  </div>;
}
