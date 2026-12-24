import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { passwordProblem } from "@/lib/password";
import { AuthCard, btnCls, inputCls } from "@/components/AuthCard";
import { PasswordInput } from "@/components/PasswordInput";
import { SocialLogin } from "@/components/SocialLogin";

export const Route = createFileRoute("/register")({ staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Create account — Comfort Z" },
      { name: "description", content: "Create your Comfort Z account to shop across Bangladesh." },
      { property: "og:title", content: "Create account — Comfort Z" },
      { property: "og:description", content: "Create your Comfort Z account to shop across Bangladesh." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const rule = passwordProblem(password);
    if (rule) return setError(rule);
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin, data: { full_name: name } },
    });
    setBusy(false);
    if (error) return setError(error.message);
    // When email confirmation is off, Supabase signs the user in right away.
    if (data.session) return navigate({ to: "/account" });
    setDone(true);
  }

  if (done)
    return (
      <AuthCard title="Check your email" subtitle={`We sent a confirmation link to ${email}.`}>
        <Link to="/login" className="font-semibold text-brand-deep hover:text-primary">Back to log in</Link>
      </AuthCard>
    );

  return (
    <AuthCard title="Create your account" subtitle="Join Comfort Z in a few seconds.">
      <form onSubmit={onSubmit} className="space-y-4">
        <input className={inputCls} required placeholder="Full name" autoComplete="name" aria-label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={inputCls} type="email" required placeholder="Email address" autoComplete="email" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
        <div><PasswordInput required minLength={8} autoComplete="new-password" aria-label="Password" placeholder="Create a password" aria-describedby="pw-hint" value={password} onChange={(e) => setPassword(e.target.value)} /><p id="pw-hint" className="mt-1.5 px-1 text-xs text-muted-foreground">At least 8 characters, with letters and numbers.</p></div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <button className={btnCls} disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
      <SocialLogin />
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account? <Link to="/login" className="font-semibold text-brand-deep hover:text-primary">Log in</Link>
      </p>
    </AuthCard>
  );
}
