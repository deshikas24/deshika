import { useState } from "react";
import { openSocialSignIn, type SocialProvider } from "@/lib/oauth";
import { Button } from './ui/button';

type Provider = SocialProvider;

function GoogleIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="!size-[18px]" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;
}
function FacebookIcon() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path fill="#1877F2" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z"/></svg>;
}

/** Social sign-in buttons. Returns to /login, which forwards a signed-in user to their account. */
export function SocialLogin() {
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function go(provider: Provider) {
    setBusy(provider);
    setError(null);
    try { await openSocialSignIn(provider); }
    catch (e) { setBusy(null); setError(e instanceof Error ? e.message : 'Sign-in could not be opened. Please try again.'); }
  }
  const btn = "flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border bg-background px-4 text-sm font-semibold text-foreground shadow-sm transition hover:border-primary hover:bg-muted disabled:opacity-60";
  return (
    <div className="mt-8">
      <div className="flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground"><span className="h-px flex-1 bg-border" />or continue with<span className="h-px flex-1 bg-border" /></div>
      <div className="mt-4 grid gap-3">
        <Button variant="outline" type="button" className="min-h-12 w-full gap-2.5 border-google-border bg-google-background px-3 font-medium text-google-foreground hover:bg-google-background hover:text-google-foreground" disabled={!!busy} onClick={() => go("google")} aria-label="Continue with Google"><GoogleIcon />{busy === "google" ? "Opening…" : "Continue with Google"}</Button>
        <Button variant="outline" type="button" className={btn} disabled={!!busy} onClick={() => go("facebook")} aria-label="Continue with Facebook"><FacebookIcon />{busy === "facebook" ? "Opening…" : "Continue with Facebook"}</Button>
      </div>
      {error && <p className="mt-3 text-center text-sm text-destructive">{error}</p>}
    </div>
  );
}
