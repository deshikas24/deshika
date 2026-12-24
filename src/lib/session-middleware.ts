import { createMiddleware } from '@tanstack/react-start';
import { supabase } from '@/lib/supabase/client';

export const attachStoreSession = createMiddleware({ type: 'function' }).client(async ({ next }) => {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error('Your session could not be checked. Please sign in again.');
  return next({ headers: data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {} });
});