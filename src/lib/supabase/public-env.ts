// Public store connection for server code. Runtime variables win; the values baked in at
// build time (VITE_*) are the fallback, so a host that only has the build variables still works.
function runtimeEnv(name: string): string | undefined {
  if (typeof process === 'undefined') return undefined;
  return process.env[name] || undefined;
}

export function publicSupabaseUrl(): string | undefined {
  return runtimeEnv('SUPABASE_URL') || import.meta.env['VITE_SUPABASE_URL'] || undefined;
}

export function publicSupabaseKey(): string | undefined {
  return runtimeEnv('SUPABASE_PUBLISHABLE_KEY') || import.meta.env['VITE_SUPABASE_ANON_KEY'] || import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] || undefined;
}
