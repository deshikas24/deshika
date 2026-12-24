import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@lovable.dev/vite-tanstack-config', () => ({ defineConfig: (options: unknown) => options }));

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe('Cloudflare Pages deployment selection', () => {
  it('emits the complete server and public output for the explicit Pages build', async () => {
    vi.stubEnv('NITRO_PRESET', 'cloudflare-pages');
    vi.stubEnv('CF_PAGES', '');
    const { default: options } = await import('../../vite.config');
    expect(options).toMatchObject({ nitro: {
      preset: 'cloudflare-pages',
      output: { dir: 'dist', publicDir: 'dist', serverDir: 'dist/_worker.js' },
      cloudflare: { nodeCompat: true, deployConfig: true },
    }, tanstackStart: { server: { entry: 'server' } } });
  });

  it('selects Pages when running in Cloudflare Pages CI', async () => {
    vi.stubEnv('NITRO_PRESET', '');
    vi.stubEnv('CF_PAGES', '1');
    const { default: options } = await import('../../vite.config');
    expect(options).toMatchObject({ nitro: { preset: 'cloudflare-pages' } });
  });

  it('does not override the default deployment outside Pages', async () => {
    vi.stubEnv('NITRO_PRESET', '');
    vi.stubEnv('CF_PAGES', '');
    const { default: options } = await import('../../vite.config');
    expect(options).toMatchObject({ nitro: { cloudflare: { nodeCompat: true } } });
    expect(options).not.toMatchObject({ nitro: { preset: 'cloudflare-pages' } });
  });
});