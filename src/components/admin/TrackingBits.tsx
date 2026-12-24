import { formatDateTime } from "@/lib/dates";

export function StatusBadge({ ok, on = true, label }: { ok: boolean; on?: boolean; label?: string }) {
  const text = label ?? (!ok ? "Not configured" : on ? "Configured" : "Configured · Off");
  const cls = !ok ? "bg-muted text-muted-foreground" : on ? "bg-success/15 text-success" : "bg-warning/20 text-warning-foreground";
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{text}</span>;
}

export type LogRow = { id: string; provider: string; event_name: string; ok: boolean; status_code: number | null; message: string | null; is_test: boolean; created_at: string };
export function EventLog({ rows, loading }: { rows: LogRow[]; loading: boolean }) {
  if (loading) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
  if (!rows.length) return <p className="p-4 text-sm text-muted-foreground">No server events sent yet.</p>;
  return <ul className="divide-y">{rows.map((r) => <li key={r.id} className="space-y-1 p-3 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${r.ok ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive"}`}>{r.ok ? "Success" : "Failed"}</span>
      <b className="capitalize">{r.provider === "meta" ? "Meta" : "TikTok"}</b><span>{r.event_name}</span>
      {r.is_test && <span className="rounded bg-primary/15 px-1.5 text-[10px] font-bold uppercase text-brand-deep">Test</span>}
      <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(r.created_at)}</span>
    </div>
    {!r.ok && r.message && <p className="break-words text-xs text-muted-foreground">{r.status_code ? `${r.status_code} · ` : ""}{r.message}</p>}
  </li>)}</ul>;
}
