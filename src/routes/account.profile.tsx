import { useAuth } from "@/lib/auth";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { requireUserId, validateProfile, type ProfileInput } from "@/lib/account";
import { inputCls } from "@/components/AuthCard";
import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui/button';
import { passwordProblem } from '@/lib/password';
import { pageHead } from '@/lib/seo';

export const Route = createFileRoute("/account/profile")({ staticData: { sitemap: false }, head: () => pageHead({ path: '/account/profile', title: 'Profile settings — Comfort Z', description: 'Manage your Comfort Z profile, address and password.', noindex: true }), component: Profile });

const empty: ProfileInput = { full_name: "", phone: "", address: "", city: "" };

function Profile() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data, isPending, error } = useQuery({
    queryKey: ["account", user?.id, "profile"],
    enabled: !!user,
    queryFn: async () => {
      const uid = await requireUserId();
      const { data, error } = await supabase.from("profiles").select("full_name, phone, address, city").eq("id", uid).maybeSingle();
      if (error) throw error;
      return { full_name: data?.full_name ?? "", phone: data?.phone ?? "", address: data?.address ?? "", city: data?.city ?? "" };
    },
  });
  const [form, setForm] = useState<ProfileInput>(empty);
  useEffect(() => { setForm(data ?? empty); }, [data, user?.id]);

  const save = useMutation({
    mutationFn: async (p: ProfileInput) => {
      const uid = await requireUserId();
      const { error } = await supabase.from("profiles").upsert({ id: uid, full_name: p.full_name.trim(), phone: p.phone.trim() || null, address: p.address.trim() || null, city: p.city.trim() || null });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Profile saved"); qc.invalidateQueries({ queryKey: ["account"] }); },
    onError: () => toast.error("Your profile couldn't be saved. Please try again."),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const msg = validateProfile(form);
    if (msg) { toast.error(msg); return; }
    save.mutate(form);
  }
  const set = (k: keyof ProfileInput) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  if (isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (error) return <p className="text-destructive">Your profile couldn't be loaded. Please refresh.</p>;
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-extrabold text-brand-deep">Profile Settings</h1>
      <form onSubmit={onSubmit} className="space-y-4 rounded-xl border bg-card p-5 shadow-sm">
        <label className="block text-sm font-medium">Full name<input className={`${inputCls} mt-1`} required value={form.full_name} onChange={set("full_name")} /></label>
        <label className="block text-sm font-medium">Phone number<input className={`${inputCls} mt-1`} inputMode="tel" placeholder="01712345678" value={form.phone} onChange={set("phone")} /></label>
        <label className="block text-sm font-medium">Default shipping address<textarea className={`${inputCls} mt-1`} rows={3} value={form.address} onChange={set("address")} /></label>
        <label className="block text-sm font-medium">City / District<input className={`${inputCls} mt-1`} value={form.city} onChange={set("city")} /></label>
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save profile"}</Button>
      </form>
      <ChangePassword key={user?.id} />
    </div>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    const problem = passwordProblem(password);
    if (problem || password !== confirm) { setError(problem ?? 'Passwords do not match.'); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password, current_password: current });
      if (error) throw error;
      setCurrent(''); setPassword(''); setConfirm(''); toast.success('Password changed.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Your password could not be changed.'); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-4 border-t pt-6">
    <h2 className="text-lg font-bold">Change password</h2>
    <PasswordInput aria-label="Current password" placeholder="Current password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
    <PasswordInput aria-label="New password" placeholder="New password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
    <PasswordInput aria-label="Confirm new password" placeholder="Confirm new password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={busy}>{busy ? 'Updating…' : 'Change password'}</Button>
  </form>;
}
