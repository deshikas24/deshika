import { afterEach, describe, expect, it, vi } from 'vitest';
const { signIn } = vi.hoisted(() => ({ signIn: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: { auth: { signInWithOAuth: signIn } } }));
import { openSocialSignIn } from '@/lib/oauth';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe('social provider availability', () => {
  it('does not redirect to an unsupported Google provider', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ external: { google: false } }) }));
    await expect(openSocialSignIn('google')).rejects.toThrow('Google sign-in is not enabled yet.');
    expect(signIn).not.toHaveBeenCalled();
  });
  it('returns Google sign-in to the public login page', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ external: { google: true } }) }));
    signIn.mockResolvedValue({ data: { url: null }, error: new Error('test') });
    await expect(openSocialSignIn('google')).rejects.toThrow('Sign-in could not be opened.');
    expect(signIn).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${window.location.origin}/login`, skipBrowserRedirect: true } });
  });
});