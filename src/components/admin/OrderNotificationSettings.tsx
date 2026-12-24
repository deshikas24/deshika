import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { Switch } from "@/components/ui/switch";
import { inputCls } from "@/components/AuthCard";
import { isAdminEmail } from "@/lib/order-alerts";
import { notificationSettingsQuery } from "./AdminOrderAlerts";

export function OrderNotificationSettings() {
  const qc = useQueryClient();
  const { data, isPending, error } = useQuery(notificationSettingsQuery);
  const [form, setForm] = useState({ enabled: true, email_enabled: true, browser_enabled: true, admin_email: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setForm({ ...data, admin_email: data.admin_email ?? "" }); }, [data]);

  async function save() {
    const email = form.admin_email.trim();
    if (email && !isAdminEmail(email)) { toast.error("Enter a valid email address, e.g. yourname@gmail.com."); return; }
    setBusy(true);
    const { error } = await supabase.from("notification_settings").update({ ...form, admin_email: email || null }).eq("id", 1);
    setBusy(false);
    if (error) { toast.error("Couldn't save notification settings. Please try again."); return; }
    toast.success("Notification settings saved.");
    void qc.invalidateQueries({ queryKey: notificationSettingsQuery.queryKey });
  }

  if (isPending) return <div className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Loading notification settings…</div>;
  if (error || !data) return <div className="rounded-xl border bg-card p-5 text-sm text-destructive">Notification settings couldn't be loaded. Please refresh.</div>;

  const row = "flex items-start justify-between gap-4 py-3";
  return (
    <section className="rounded-xl border bg-card p-5 shadow-sm">
      <h2 className="font-bold text-brand-deep">Order notifications</h2>
      <p className="text-sm text-muted-foreground">Get told the moment a customer places an order.</p>
      <div className="mt-3 divide-y">
        <label className={row}>
          <span><span className="block text-sm font-semibold">All order notifications</span><span className="block text-xs text-muted-foreground">Master switch. Turn off to pause every alert below.</span></span>
          <Switch checked={form.enabled} onCheckedChange={(v) => setForm((f) => ({ ...f, enabled: v }))} aria-label="All order notifications" />
        </label>
        <label className={`${row} ${form.enabled ? "" : "opacity-50"}`}>
          <span><span className="block text-sm font-semibold">Phone & browser alerts</span><span className="block text-xs text-muted-foreground">Then tap “Turn on alerts” at the top of the admin panel on each phone or computer. Alerts, a chime and a new-order count arrive within about 10 seconds while the admin panel is open.</span></span>
          <Switch checked={form.browser_enabled} disabled={!form.enabled} onCheckedChange={(v) => setForm((f) => ({ ...f, browser_enabled: v }))} aria-label="Phone and browser alerts" />
        </label>
        <label className={`${row} ${form.enabled ? "" : "opacity-50"}`}>
          <span><span className="block text-sm font-semibold">Email alerts</span><span className="block text-xs text-muted-foreground">Sends a “New order” email to the address below.</span><span className="mt-1 block text-xs font-medium text-warning">Not sending yet: emails start once a sender email address for your shop is set up.</span></span>
          <Switch checked={form.email_enabled} disabled={!form.enabled} onCheckedChange={(v) => setForm((f) => ({ ...f, email_enabled: v }))} aria-label="Email alerts" />
        </label>
        <div className="py-3">
          <label htmlFor="admin-alert-email" className="text-sm font-semibold">Alert email (Gmail)</label>
          <input id="admin-alert-email" type="email" className={`${inputCls} mt-1.5`} placeholder="yourname@gmail.com" autoComplete="email" value={form.admin_email} onChange={(e) => setForm((f) => ({ ...f, admin_email: e.target.value }))} />
          <p className="mt-1 text-xs text-muted-foreground">Only admins can see this address.</p>
        </div>
      </div>
      <button type="button" onClick={save} disabled={busy} className="mt-2 rounded-full bg-gradient-brand px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : "Save notification settings"}</button>
    </section>
  );
}
