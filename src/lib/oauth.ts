import { supabase } from '@/lib/supabase/client';

export type SocialProvider = 'google' | 'facebook';

/** Check public provider settings before navigating so disabled providers never open an error page. */
export async function openSocialSignIn(provider: SocialProvider): Promise<void> {
  const base = import.meta.env['VITE_SUPABASE_URL'];
  const key = import.meta.env['VITE_SUPABASE_ANON_KEY'] || import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
  if (!base || !key) throw new Error('Social sign-in is unavailable. Please use email and password.');
  const response = await fetch(`${base.replace(/\/+$/, '')}/auth/v1/settings`, { headers: { apikey: key } });
  if (!response.ok) throw new Error('Unable to check sign-in availability. Please try again.');
  const settings: { external?: Partial<Record<SocialProvider, boolean>> } = await response.json();
  if (!settings.external?.[provider]) throw new Error(`${provider === 'google' ? 'Google' : 'Facebook'} sign-in is not enabled yet. Please use email and password.`);
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/login`, skipBrowserRedirect: true } });
  if (error || !data.url) throw new Error('Sign-in could not be opened. Please try again.');
  window.location.assign(data.url);
}