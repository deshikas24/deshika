import { passwordProblem } from "@/lib/password";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { AuthCard, btnCls, inputCls } from "@/components/AuthCard";
import { createFirstAdmin, getAdminSetupStatus } from "@/lib/admin.functions";
import { OWNER_ADMIN_EMAIL } from "@/lib/admin-owner";

export const Route = createFileRoute("/admin_/setup")({ staticData: { sitemap: false },
  beforeLoad: async () => {
    const { open } = await getAdminSetupStatus();
    if (!open) throw redirect({ to: "/admin/login" });
  },
  head: () => ({
    meta: [
      { title: "Admin setup — Deshika" },
      { name: "description", content: "Create the first Deshika admin account." },
      { property: "og:title", content: "Admin setup — Deshika" },
      { property: "og:description", content: "Create the first Deshika admin account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminSetup,
});

function AdminSetup() {
  const navigate = useNavigate();
  const create = useServerFn(createFirstAdmin);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(OWNER_ADMIN_EMAIL);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setError(null);
    if (password !== confirm) return setError("Passwords don't match.");
    const rule = passwordProblem(password);
    if (rule) return setError(rule);
    setBusy(true);
    try {
      const res = await create({ data: { email, password, fullName } });
      if (!res.ok) { setBusy(false); return setError(res.error); }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      navigate({ to: error ? "/admin/login" : "/admin" });
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "Setup failed.");
    }
  }

  return (
    <AuthCard title="Set up your admin account" subtitle="This one-time page creates the first Super Admin, then locks itself.">
      <form onSubmit={onSubmit} className="space-y-4">
        <input className={inputCls} placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        <input className={inputCls} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={inputCls} type="password" required minLength={8} placeholder="Password (8+ characters, letters and numbers)" value={password} onChange={(e) => setPassword(e.target.value)} />
        <input className={inputCls} type="password" required placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <button className={btnCls} disabled={busy}>{busy ? "Creating…" : "Create admin account"}</button>
      </form>
    </AuthCard>
  );
}
