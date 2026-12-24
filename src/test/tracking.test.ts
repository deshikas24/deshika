import { describe, expect, it } from 'vitest';
import { activeTags, normalizeTracking } from '@/lib/tracking-settings';
import { metaPayload, normalizeBdPhone, sha256, summarizeResponse, tiktokPayload, tiktokEventName, type EventContext } from '@/lib/capi';

describe('tracking settings', () => {
  it('drops malformed IDs so no script loads', () => {
    const s = normalizeTracking({ metaPixelId: 'abc<script>', ga4Id: 'UA-1', gtmId: 'GTM-<x>', tiktokPixelId: 'bad id' });
    expect([s.metaPixelId, s.ga4Id, s.gtmId, s.tiktokPixelId]).toEqual(['', '', '', '']);
    const ok = normalizeTracking({ metaPixelId: ' 123456789012345 ', ga4Id: 'g-abc123', gtmId: 'gtm-ab12cd', tiktokPixelId: 'c4abcdef1234567890' });
    expect([ok.metaPixelId, ok.ga4Id, ok.gtmId, ok.tiktokPixelId]).toEqual(['123456789012345', 'G-ABC123', 'GTM-AB12CD', 'C4ABCDEF1234567890']);
  });
  it('a tool only runs when its ID is set AND its switch is on', () => {
    expect(activeTags(normalizeTracking({ metaPixelId: '123456789012345', metaEnabled: false })).meta).toBe(false);
    expect(activeTags(normalizeTracking({ metaPixelId: '123456789012345' })).meta).toBe(true);
    expect(activeTags(normalizeTracking({ metaEnabled: true })).meta).toBe(false);
  });
  it('server events are off until switched on; banner defaults to required regions', () => {
    const s = normalizeTracking({});
    expect(s.metaServerEnabled).toBe(false);
    expect(s.tiktokServerEnabled).toBe(false);
    expect(s.consentMode).toBe('required');
    expect(normalizeTracking({ consentMode: 'everyone' }).consentMode).toBe('everyone');
  });
});

describe('server event payloads', () => {
  const ctx: EventContext = { eventName: 'Purchase', eventId: 'purchase-abc', eventTime: 1_800_000_000, url: 'https://comfortz.xyz/order-success/abc', ip: '1.2.3.4', userAgent: 'UA', fbp: 'fb.1.1.1', items: [{ id: 'p1', name: 'Chopper', price: 890, quantity: 2 }], value: 1850, orderId: 'abc' };
  it('normalises Bangladeshi phones to +880 format', () => {
    expect(normalizeBdPhone('01711-111111')).toBe('+8801711111111');
    expect(normalizeBdPhone('+8801711111111')).toBe('+8801711111111');
    expect(normalizeBdPhone('12345')).toBeNull();
  });
  it('hashes with SHA-256', async () => {
    expect(await sha256('8801711111111')).toMatch(/^[0-9a-f]{64}$/);
    expect(await sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('Meta payload keeps the browser event_id, BDT and partner agent', () => {
    const p = metaPayload(ctx, 'TEST1');
    expect(p.data[0]!.event_id).toBe('purchase-abc');
    expect(p.data[0]!.custom_data['currency']).toBe('BDT');
    expect(p.data[0]!.custom_data['value']).toBe(1850);
    expect(p.data[0]!.action_source).toBe('website');
    expect(p.partner_agent).toBe('lovable');
    expect(p.test_event_code).toBe('TEST1');
    expect(p.data[0]!.user_data['ph']).toBeUndefined();
  });
  it('TikTok payload uses CompletePayment for purchases with the same event_id', () => {
    const p = tiktokPayload(ctx, 'C4ABC', undefined);
    expect(p.data[0]!.event).toBe('CompletePayment');
    expect(p.data[0]!.event_id).toBe('purchase-abc');
    expect(p.event_source_id).toBe('C4ABC');
    expect(tiktokEventName('AddToCart')).toBe('AddToCart');
  });
  it('log messages never contain tokens', () => {
    expect(summarizeResponse('error access_token=SECRET123 bad')).not.toContain('SECRET123');
  });
});
