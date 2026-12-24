import { pageHead } from "@/lib/seo";
import { passwordProblem } from "@/lib/password";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { inputCls } from "@/components/AuthCard";
import { OrderNotificationSettings } from "@/components/admin/OrderNotificationSettings";

export const Route = createFileRoute("/admin/settings")({ staticData: { sitemap: false }, head: () => pageHead({ path: "/admin/settings", title: "Store settings — Comfort Z Admin", description: "Manage store settings for your Comfort Z store.", noindex: true }), component: SettingsPage });

async function verifyCurrentPassword(password: string) {
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!email) throw new Error("You're signed out. Please log in again.");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error("Current password is incorrect.");
}

function SettingsPage() {
  const [email, setEmail] = useState("");
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? "")); }, []);

  return (
    <div className="max-w-2xl space-y-6">
      <div><h1 className="text-2xl font-extrabold text-brand-deep">Account settings</h1><p className="text-sm text-muted-foreground">Signed in as {email || "…"}</p></div>
      <OrderNotificationSettings />
      <SettingsForm
        title="Change email"
        submitLabel="Update email"
        fields={[{ name: "email", label: "New email", type: "email" }]}
        onSubmit={async (v) => {
          await verifyCurrentPassword(v.get("current"));
          const { error } = await supabase.auth.updateUser({ email: v.get("email").trim() });
          if (error) throw error;
          return "Check both your old and new inboxes to confirm the change.";
        }}
      />
      <SettingsForm
        title="Change password"
        submitLabel="Update password"
        fields={[{ name: "password", label: "New password", type: "password" }, { name: "confirm", label: "Confirm new password", type: "password" }]}
        onSubmit={async (v) => {
          const rule = passwordProblem(v.get("password"));
          if (rule) throw new Error(rule);
          if (v.get("password") !== v.get("confirm")) throw new Error("New passwords don't match.");
          await verifyCurrentPassword(v.get("current"));
          const { error } = await supabase.auth.updateUser({ password: v.get("password"), current_password: v.get("current") } as never);
          if (error) throw error;
          return "Password updated.";
        }}
      />
    </div>
  );
}

function SettingsForm({ title, submitLabel, fields, onSubmit }: {
  title: string; submitLabel: string;
  fields: { name: string; label: string; type: string }[];
  onSubmit: (v: { [k: string]: string } & { get: (k: string) => string }) => Promise<string>;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { setMsg({ ok: true, text: await onSubmit(Object.assign({}, values, { get: (k: string) => values[k] ?? "" })) }); setValues({}); }
    catch (err) { setMsg({ ok: false, text: err instanceof Error ? err.message : "Something went wrong." }); }
    setBusy(false);
  }
  const all = [...fields, { name: "current", label: "Current password", type: "password" }];
  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
      <h2 className="font-bold">{title}</h2>
      {all.map((f) => (
        <label key={f.name} className="block text-sm font-medium">{f.label}
          <input className={`${inputCls} mt-1`} type={f.type} required value={values[f.name] ?? ""} onChange={(e) => setValues((s) => ({ ...s, [f.name]: e.target.value }))} />
        </label>
      ))}
      {msg && <p className={`text-sm ${msg.ok ? "text-muted-foreground" : "text-destructive"}`}>{msg.text}</p>}
      <button disabled={busy} className="rounded-full bg-gradient-brand px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Saving…" : submitLabel}</button>
    </form>
  );
}
