import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/lib/supabase/auth-middleware';
import { metaPayload, normalizeBdPhone, sha256, summarizeResponse, tiktokPayload, type EventContext, type EventItem, type ServerEventName } from './capi';
import { normalizeTracking, TRACKING_KEY, type TrackingSettings } from './tracking-settings';

/* Server-side Meta Conversions API + TikTok Events API. Tokens are read only here, from the private
   tracking_secrets table, and never returned to the browser. */

const META_API = 'https://graph.facebook.com/v21.0';
const TIKTOK_API = 'https://business-api.tiktok.com/open_api/v1.3/event/track/';
const SECRET_KEYS = ['meta_capi_token', 'meta_test_code', 'tiktok_api_token', 'tiktok_test_code'] as const;
type SecretKey = (typeof SECRET_KEYS)[number];
type Admin = Awaited<typeof import('@/lib/supabase/client.server')>['supabaseAdmin'];

async function loadConfig(admin: Admin) {
  const [settings, secrets] = await Promise.all([
    admin.from('site_settings').select('value').eq('key', TRACKING_KEY).maybeSingle(),
    admin.from('tracking_secrets').select('key, value'),
  ]);
  const s = normalizeTracking(settings.data?.value);
  const map = new Map((secrets.data ?? []).map((r) => [r.key as SecretKey, r.value]));
  return { s, secret: (k: SecretKey) => map.get(k) ?? '' };
}

type Provider = 'meta' | 'tiktok';
async function deliver(admin: Admin, provider: Provider, s: TrackingSettings, token: string, ctx: EventContext, testCode: string | undefined, isTest: boolean) {
  let ok = false, status: number | null = null, message = '';
  try {
    const res = provider === 'meta'
      ? await fetch(`${META_API}/${s.metaPixelId}/events`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...metaPayload(ctx, testCode), access_token: token }), signal: AbortSignal.timeout(8000) })
      : await fetch(TIKTOK_API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Access-Token': token }, body: JSON.stringify(tiktokPayload(ctx, s.tiktokPixelId, testCode)), signal: AbortSignal.timeout(8000) });
    status = res.status;
    const text = await res.text();
    message = summarizeResponse(text);
    // TikTok answers HTTP 200 with a non-zero "code" on errors.
    ok = res.ok && (provider === 'meta' || /"code"\s*:\s*0\b/.test(text));
  } catch (e) {
    message = e instanceof Error ? summarizeResponse(e.message) : 'Request failed';
  }
  await admin.from('tracking_event_log').insert({ provider, event_name: ctx.eventName, event_id: ctx.eventId, ok, status_code: status, message, is_test: isTest });
  return { provider, ok, status, message };
}

function requestMeta() {
  const fwd = getRequestHeader('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = getRequestHeader('cf-connecting-ip') ?? fwd ?? undefined;
  return { ip: ip || undefined, userAgent: getRequestHeader('user-agent')?.slice(0, 500) || undefined };
}

const optStr = z.string().trim().max(300).optional();
const eventSchema = z.object({
  event: z.enum(['AddToCart', 'InitiateCheckout', 'Purchase', 'Lead']),
  eventId: z.string().regex(/^[A-Za-z0-9_-]{8,100}$/),
  url: z.string().url().max(500).refine((u) => /^https?:\/\//.test(u)),
  items: z.array(z.object({ productId: z.string().uuid(), variantId: z.string().uuid().optional(), quantity: z.number().int().min(1).max(999) })).max(50).default([]),
  orderId: z.string().uuid().optional(),
  receiptToken: z.string().uuid().optional(),
  fbp: optStr, fbc: optStr, ttclid: optStr, ttp: optStr,
  /** The browser only calls this after advertising permission; matching needs an explicit "Accept". */
  adConsent: z.literal(true),
  explicitConsent: z.boolean(),
}).strict();

/** Public: browser asks the server to mirror an event it already fired, with the same event_id. Values come from the database, never from the caller. */
export const sendServerEvent = createServerFn({ method: 'POST' }).inputValidator(eventSchema).handler(async ({ data }) => {
  setResponseHeader('Cache-Control', 'no-store');
  const { supabaseAdmin: admin } = await import('@/lib/supabase/client.server');
  const { s, secret } = await loadConfig(admin);
  const useMeta = s.metaServerEnabled && !!s.metaPixelId && !!secret('meta_capi_token');
  const useTiktok = s.tiktokServerEnabled && !!s.tiktokPixelId && !!secret('tiktok_api_token');
  if (!useMeta && !useTiktok) return { sent: 0 };

  let items: EventItem[] = [];
  let value = 0;
  let eventTime = Math.floor(Date.now() / 1000);
  let eventId = data.eventId;
  let phone: string | null = null;

  if (data.event === 'Purchase') {
    if (!data.orderId || !data.receiptToken) return { sent: 0 };
    const receipt = await admin.rpc('read_store_receipt', { p_order_id: data.orderId, p_receipt_token: data.receiptToken });
    if (receipt.error || !receipt.data?.[0]) return { sent: 0 };
    const order = await admin.from('orders').select('id, phone, total, created_at, is_test, order_items(product_id, product_name, unit_price, quantity)').eq('id', data.orderId).maybeSingle();
    if (!order.data || order.data.is_test) return { sent: 0 };
    eventTime = Math.floor(new Date(order.data.created_at).getTime() / 1000);
    if (Date.now() / 1000 - eventTime > 7 * 86400) return { sent: 0 };
    eventId = `purchase-${order.data.id}`;
    value = Number(order.data.total);
    items = order.data.order_items.map((i) => ({ id: i.product_id ?? i.product_name, name: i.product_name, price: Number(i.unit_price), quantity: i.quantity }));
    phone = order.data.phone;
  } else {
    const ids = [...new Set(data.items.map((i) => i.productId))];
    if (!ids.length) return { sent: 0 };
    const [products, variants] = await Promise.all([
      admin.from('products').select('id, name, price, is_active, categories(name)').in('id', ids),
      admin.from('product_variants').select('id, product_id, price').in('product_id', ids),
    ]);
    for (const line of data.items) {
      const p = products.data?.find((x) => x.id === line.productId && x.is_active);
      if (!p) continue;
      const v = line.variantId ? variants.data?.find((x) => x.id === line.variantId && x.product_id === p.id) : undefined;
      const price = Number(v?.price ?? p.price);
      items.push({ id: p.id, name: p.name, price, quantity: line.quantity, category: p.categories?.name ?? undefined });
      value += price * line.quantity;
    }
    if (!items.length) return { sent: 0 };
  }

  const hashedPhone = data.explicitConsent && phone ? normalizeBdPhone(phone) : null;
  const ctx: EventContext = {
    eventName: data.event, eventId, eventTime, url: data.url, ...requestMeta(),
    fbp: data.fbp, fbc: data.fbc, ttclid: data.ttclid, ttp: data.ttp,
    hashedPhone: hashedPhone ? await sha256(hashedPhone.replace('+', '')) : undefined,
    items, value, orderId: data.event === 'Purchase' ? data.orderId : undefined,
  };
  const ttCtx: EventContext = { ...ctx, hashedPhone: hashedPhone ? await sha256(hashedPhone) : undefined };

  // Skip a provider that already accepted this event_id (receipt reloads, retries).
  const done = await admin.from('tracking_event_log').select('provider').eq('event_id', eventId).eq('ok', true);
  const already = new Set((done.data ?? []).map((r) => r.provider));
  const jobs: Promise<unknown>[] = [];
  if (useMeta && !already.has('meta')) jobs.push(deliver(admin, 'meta', s, secret('meta_capi_token'), ctx, undefined, false));
  if (useTiktok && !already.has('tiktok')) jobs.push(deliver(admin, 'tiktok', s, secret('tiktok_api_token'), ttCtx, undefined, false));
  await Promise.all(jobs);
  return { sent: jobs.length };
});

async function assertAdmin(context: { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: boolean | null }> }; userId: string }) {
  const { data } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (data !== true) throw new Error('Only admins can do this.');
}

/** Admin: which private values are saved (never the values themselves). */
export const getTrackingSecretStatus = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader('Cache-Control', 'no-store');
  await assertAdmin(context);
  const { supabaseAdmin: admin } = await import('@/lib/supabase/client.server');
  const { data } = await admin.from('tracking_secrets').select('key');
  const have = new Set((data ?? []).map((r) => r.key));
  return { metaToken: have.has('meta_capi_token'), metaTestCode: have.has('meta_test_code'), tiktokToken: have.has('tiktok_api_token'), tiktokTestCode: have.has('tiktok_test_code') };
});

const secretValue = z.string().trim().max(1000).regex(/^[\x21-\x7E]*$/, 'Remove spaces or special characters.').optional();
/** Admin: undefined keeps a value, "" removes it, anything else replaces it. */
export const saveTrackingSecrets = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ meta_capi_token: secretValue, meta_test_code: secretValue, tiktok_api_token: secretValue, tiktok_test_code: secretValue }).strict())
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: admin } = await import('@/lib/supabase/client.server');
    for (const key of SECRET_KEYS) {
      const v = data[key];
      if (v === undefined) continue;
      const r = v === '' ? await admin.from('tracking_secrets').delete().eq('key', key) : await admin.from('tracking_secrets').upsert({ key, value: v, updated_at: new Date().toISOString() });
      if (r.error) throw new Error('Could not save. Please try again.');
    }
    return { ok: true };
  });

/** Admin: sends one test event with the saved test event code so it shows in Meta/TikTok "Test events". */
export const sendTrackingTest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ provider: z.enum(['meta', 'tiktok']), url: z.string().url().max(500) }).strict())
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: admin } = await import('@/lib/supabase/client.server');
    const { s, secret } = await loadConfig(admin);
    const isMeta = data.provider === 'meta';
    const pixel = isMeta ? s.metaPixelId : s.tiktokPixelId;
    const token = secret(isMeta ? 'meta_capi_token' : 'tiktok_api_token');
    const testCode = secret(isMeta ? 'meta_test_code' : 'tiktok_test_code');
    if (!pixel) return { ok: false, message: `Add the ${isMeta ? 'Meta Pixel' : 'TikTok Pixel'} ID and save first.` };
    if (!token) return { ok: false, message: 'Add the access token first.' };
    if (!testCode) return { ok: false, message: 'Add the test event code first, so this test does not count as a real event.' };
    const eventName: ServerEventName = 'PageView';
    const ctx: EventContext = { eventName, eventId: `test-${crypto.randomUUID()}`, eventTime: Math.floor(Date.now() / 1000), url: data.url, ...requestMeta(), items: [], value: 0 };
    const r = await deliver(admin, data.provider, s, token, ctx, testCode, true);
    await admin.from('tracking_event_log').delete().lt('created_at', new Date(Date.now() - 30 * 86400_000).toISOString());
    return { ok: r.ok, message: r.ok ? 'Test event accepted. Check Test events in your ads manager.' : `Failed (${r.status ?? 'no response'}): ${r.message}` };
  });
