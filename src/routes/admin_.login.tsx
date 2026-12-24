import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { AuthCard, btnCls, inputCls } from "@/components/AuthCard";
import { currentUserIsAdmin } from "@/lib/admin";

export const Route = createFileRoute("/admin_/login")({ staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Admin login — Comfort Z" },
      { name: "description", content: "Sign in to the Comfort Z admin panel." },
      { property: "og:title", content: "Admin login — Comfort Z" },
      { property: "og:description", content: "Sign in to the Comfort Z admin panel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLogin,
});

function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setBusy(false); return setError(error.message); }
    if (!(await currentUserIsAdmin())) {
      await supabase.auth.signOut();
      setBusy(false);
      return setError("This account doesn't have admin access.");
    }
    navigate({ to: "/admin" });
  }

  return (
    <AuthCard title="Admin login" subtitle="Sign in to manage your store.">
      <form onSubmit={onSubmit} className="space-y-4">
        <input className={inputCls} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={inputCls} type="password" required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <button className={btnCls} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">First time? <Link to="/admin/setup" className="font-semibold text-brand-deep hover:text-primary">Set up the first admin</Link></p>
    </AuthCard>
  );
}
