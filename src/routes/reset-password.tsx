import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase/client';
import { AuthCard } from '@/components/AuthCard';
import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { passwordProblem } from '@/lib/password';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute('/reset-password')({
  staticData: { sitemap: false },
  head: () => pageHead({ path: '/reset-password', title: 'Reset password — Comfort Z', description: 'Set a new password using your secure Comfort Z recovery link.', noindex: true }),
  component: ResetPassword,
});

function ResetPassword() {
  const { recovery, loading } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    const problem = passwordProblem(password);
    if (problem || password !== confirm) { setError(problem ?? 'Passwords do not match.'); return; }
    setBusy(true);
    try {
      const { data: verified, error: verifyError } = await supabase.auth.getUser();
      if (!recovery || verifyError || !verified.user) throw new Error('This reset link has expired. Request a new link.');
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut();
      setDone(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'Your password could not be updated.'); }
    finally { setBusy(false); }
  }
  return <AuthCard title="Set a new password" subtitle="Choose a secure password for Comfort Z.">
    {done ? <div role="status"><p>Your password has been updated.</p><Link to="/login" className="mt-4 block font-semibold text-royal">Log in</Link></div> : loading ? <p>Checking reset link…</p> : !recovery ? <div><p className="text-sm">This reset link is missing or expired.</p><Link to="/forgot-password" className="mt-4 block font-semibold text-royal">Request a new reset link</Link></div> : <form onSubmit={submit} className="space-y-4">
      <PasswordInput aria-label="New password" placeholder="New password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      <PasswordInput aria-label="Confirm new password" placeholder="Confirm new password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="h-12 w-full" disabled={busy}>{busy ? 'Updating…' : 'Save new password'}</Button>
    </form>}
  </AuthCard>;
}