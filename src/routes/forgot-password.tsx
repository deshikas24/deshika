import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase/client';
import { AuthCard, inputCls } from '@/components/AuthCard';
import { Button } from '@/components/ui/button';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/forgot-password')({
  staticData: { sitemap: false },
  head: () => pageHead({ path: '/forgot-password', title: 'Forgot password — Comfort Z', description: 'Request a secure password reset link for your Comfort Z account.', noindex: true }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
      setSent(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to send the reset link. Please try again.'); }
    finally { setBusy(false); }
  }
  return <AuthCard title="Forgot password?" subtitle="Reset your Comfort Z password.">
    {sent ? <p role="status" className="text-sm">If an account uses this email, you’ll receive a password reset link. Check your inbox and spam folder.</p> : <form onSubmit={submit} className="space-y-4">
      <input aria-label="Email address" className={inputCls} type="email" autoComplete="email" placeholder="Email address" required value={email} onChange={(e) => setEmail(e.target.value)} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="h-12 w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</Button>
    </form>}
    <Link to="/login" className="mt-6 block text-center text-sm font-semibold text-royal">Back to log in</Link>
  </AuthCard>;
}