import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeTracking } from '@/lib/tracking-settings';

const permission = vi.hoisted(() => ({ granted: false, listener: () => {} }));
vi.mock('@/lib/consent', () => ({
  applySignals: vi.fn(),
  canTrack: async () => permission.granted,
  needsAnswer: async () => !permission.granted,
  onConsentChange: (listener: () => void) => { permission.listener = listener; return () => {}; },
  readChoice: () => permission.granted ? 'granted' : null,
  saveChoices: vi.fn(),
}));
vi.mock('@/lib/tracking.functions', () => ({ sendServerEvent: vi.fn(async () => ({ sent: 1 })) }));

const settings = normalizeTracking({
  consentMode: 'everyone',
  metaPixelId: '123456789012345',
  gtmId: 'GTM-AB12CD',
  tiktokPixelId: 'C4ABCDEF1234567890',
});
const vendorScripts = () => Array.from(document.head.querySelectorAll('script[src]')).map((script) => script.getAttribute('src'));

beforeEach(() => {
  permission.granted = false;
  permission.listener = () => {};
  localStorage.clear();
  document.head.querySelectorAll('script[src]').forEach((script) => script.remove());
  delete window.fbq; delete window._fbq; delete window.ttq; delete window.dataLayer;
  vi.resetModules();
});
afterEach(() => vi.restoreAllMocks());

describe('browser marketing scripts on server-capable hosting', () => {
  it('loads no vendor scripts before advertising consent', async () => {
    const { initTracking } = await import('@/lib/tracking');
    await initTracking(settings);
    expect(vendorScripts()).toEqual([]);
  });

  it('loads GTM, Meta and TikTok once after consent and queues page events', async () => {
    permission.granted = true;
    const { initTracking, track } = await import('@/lib/tracking');
    await initTracking(settings);
    await initTracking(settings);
    track.pageView('/shop');
    expect(vendorScripts()).toEqual([
      'https://connect.facebook.net/en_US/fbevents.js',
      'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=C4ABCDEF1234567890&lib=ttq',
      'https://www.googletagmanager.com/gtm.js?id=GTM-AB12CD',
    ]);
    expect(window.fbq?.queue).toContainEqual(['track', 'PageView', {}, undefined]);
    expect(window.ttq).toContainEqual(['page']);
    expect(window.dataLayer).toContainEqual({ event: 'page_view', page_path: '/shop' });
  });

  it('loads nothing for disabled vendors even with consent', async () => {
    permission.granted = true;
    const { initTracking } = await import('@/lib/tracking');
    await initTracking({ ...settings, metaEnabled: false, gtmEnabled: false, tiktokEnabled: false });
    expect(vendorScripts()).toEqual([]);
  });

  it('dispatches one current PageView when advertising is accepted without navigation', async () => {
    const { initTracking, track } = await import('@/lib/tracking');
    await initTracking(settings);
    track.pageView('/');
    permission.granted = true;
    permission.listener();
    await vi.waitFor(() => expect(window.fbq?.queue.filter((call) => Array.isArray(call) && call[0] === 'track' && call[1] === 'PageView')).toHaveLength(1));
    permission.listener();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(window.fbq?.queue.filter((call) => Array.isArray(call) && call[1] === 'PageView')).toHaveLength(1);
  });

  it('does not mark a consent-blocked Purchase as dispatched or replay it on acceptance', async () => {
    const { initTracking, track } = await import('@/lib/tracking');
    await initTracking(settings);
    track.purchase('order-blocked', 1850);
    expect(localStorage.getItem('comfort-z-tracked-order-blocked')).toBeNull();
    permission.granted = true;
    permission.listener();
    await vi.waitFor(() => expect(window.fbq).toBeDefined());
    expect(window.fbq?.queue.some((call) => Array.isArray(call) && call[1] === 'Purchase')).toBe(false);
  });

  it('dispatches Purchase once with BDT, its value and the server event ID', async () => {
    permission.granted = true;
    const { sendServerEvent } = await import('@/lib/tracking.functions');
    const { initTracking, track } = await import('@/lib/tracking');
    await initTracking({ ...settings, metaServerEnabled: true });
    track.purchase('order-verified', 1850, 'receipt-capability');
    track.purchase('order-verified', 1850, 'receipt-capability');
    const purchases = window.fbq?.queue.filter((call) => Array.isArray(call) && call[1] === 'Purchase');
    expect(purchases).toHaveLength(1);
    expect(purchases?.[0]).toEqual(['track', 'Purchase', expect.objectContaining({ value: 1850, currency: 'BDT', order_id: 'order-verified' }), { eventID: 'purchase-order-verified' }]);
    expect(sendServerEvent).toHaveBeenCalledWith({ data: expect.objectContaining({ event: 'Purchase', eventId: 'purchase-order-verified', orderId: 'order-verified', receiptToken: 'receipt-capability' }) });
  });

  it('preserves an existing Meta SDK rather than replacing its queue', async () => {
    permission.granted = true;
    const existing = Object.assign(vi.fn(), { queue: [], push: vi.fn(), loaded: true, version: '2.0' });
    window.fbq = existing;
    const { initTracking } = await import('@/lib/tracking');
    await initTracking(settings);
    expect(window.fbq).toBe(existing);
    expect(existing).toHaveBeenCalledWith('init', '123456789012345', {}, { agent: 'lovable' });
    expect(vendorScripts().some((src) => src?.includes('fbevents.js'))).toBe(false);
  });
});