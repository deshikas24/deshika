import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { AuthCard, btnCls, inputCls } from "@/components/AuthCard";
import { PasswordInput } from "@/components/PasswordInput";
import { currentUserIsAdmin } from "@/lib/admin";
import { SocialLogin } from "@/components/SocialLogin";
import { useAuth } from "@/lib/auth";
import { Button } from '@/components/ui/button';

export const Route = createFileRoute("/login")({ staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Log in — Comfort Z" },
      { name: "description", content: "Log in to your Comfort Z account." },
      { property: "og:title", content: "Log in — Comfort Z" },
      { property: "og:description", content: "Log in to your Comfort Z account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();

  // Returning from Google/Facebook (or already signed in): send to the right area.
  useEffect(() => {
    if (!user || busy) return;
    let live = true;
    currentUserIsAdmin().then((isAdmin) => { if (live) navigate({ to: isAdmin ? "/admin" : "/account", replace: true }); });
    return () => { live = false; };
  }, [user, busy, navigate]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setBusy(false); return setError(error.message); }
    const isAdmin = await currentUserIsAdmin();
    setBusy(false);
    navigate({ to: isAdmin ? "/admin" : "/account", replace: true });
  }

  return (
    <AuthCard title="Welcome back" subtitle="Log in to continue shopping.">
      <form onSubmit={onSubmit} className="space-y-4">
        <input className={inputCls} type="email" required placeholder="Email address" autoComplete="email" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordInput required placeholder="Password" autoComplete="current-password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Link to="/forgot-password" className="block text-right text-sm font-semibold text-royal">Forgot password?</Link>
        <Button className={`${btnCls} h-12`} type="submit" disabled={busy}>{busy ? "Logging in…" : "Log in"}</Button>
      </form>
      <SocialLogin />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to Comfort Z? <Link to="/register" className="font-semibold text-brand-deep hover:text-primary">Create an account</Link>
      </p>
    </AuthCard>
  );
}
