import { applySignals, canTrack, needsAnswer, onConsentChange, readChoice, saveChoices, type Purpose } from './consent';
import { activeTags, type TrackingSettings } from './tracking-settings';
import { sendServerEvent } from './tracking.functions';

/* Central tracking service. Browser-only; every function is a no-op on the server.
   advertising permission gates Meta Pixel, TikTok Pixel, GTM, custom scripts and server events;
   analytics permission gates GA4. Permission answers live in ./consent (shared with Lovable analytics). */

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[]; push: unknown; loaded: boolean; version: string };
type Ttq = unknown[] & { methods: string[]; setAndDefer: (t: Record<string, unknown>, e: string) => void; load: (id: string, opts?: unknown) => void; page: () => void; track: (e: string, p?: unknown, o?: unknown) => void; instance: unknown; _i?: Record<string, unknown>; _t?: Record<string, number>; _o?: Record<string, unknown>; disableCookie?: () => void };
declare global { interface Window { fbq?: Fbq; _fbq?: Fbq; dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; ttq?: Ttq; TiktokAnalyticsObject?: string } }

export const PURPOSES: Purpose[] = ['analytics', 'advertising'];
export const CONSENT_NOTICE_VERSION = '2026-11-14';
const NOTICE_KEY = 'comfort-z-consent-notice';

let cfg: TrackingSettings | null = null;
let ready = false;
const perm = { analytics: false, advertising: false };
const loaded = { meta: false, ga4: false, gtm: false, tiktok: false, custom: false };
let pending: (() => void)[] = [];
const later = (fn: () => void) => { if (!ready) { if (pending.length < 50) pending.push(fn); return true; } return false; };

async function allowedFor(p: Purpose) {
  if (!cfg) return false;
  return cfg.consentMode === 'everyone' ? readChoice(p) === 'granted' : canTrack(p);
}

/** Whether to show the banner, following the admin's choice. */
export async function shouldShowBanner() {
  if (!cfg || cfg.consentMode === 'off') return false;
  if (cfg.consentMode === 'everyone') return PURPOSES.some((p) => readChoice(p) === null);
  return needsAnswer(PURPOSES);
}

/** Saves the visitor's answers plus which notice they saw and when. */
export function saveConsent(choices: Record<Purpose, boolean>) {
  try { localStorage.setItem(NOTICE_KEY, JSON.stringify({ version: CONSENT_NOTICE_VERSION, at: new Date().toISOString(), ...choices })); } catch { /* ignore */ }
  saveChoices({ analytics: choices.analytics ? 'granted' : 'denied', advertising: choices.advertising ? 'granted' : 'denied' });
}

function loadPixel(id: string) {
  if (loaded.meta) return; loaded.meta = true;
  let f = window.fbq;
  if (!f) {
    const queue = function (...args: unknown[]) { if (queue.callMethod) queue.callMethod.apply(queue, args); else queue.queue.push(args); } as Fbq;
    queue.push = queue; queue.loaded = true; queue.version = '2.0'; queue.queue = [];
    f = queue;
    window.fbq = f;
    const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.appendChild(s);
  }
  if (!window._fbq) window._fbq = f;
  f('init', id, {}, { agent: 'lovable' });
}
function ensureGtag() {
  window.dataLayer = window.dataLayer || [];
  // eslint-disable-next-line prefer-rest-params
  if (!window.gtag) window.gtag = function () { window.dataLayer!.push(arguments); };
}
function loadGa(id: string) {
  if (loaded.ga4) return; loaded.ga4 = true;
  const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`; document.head.appendChild(s);
  ensureGtag();
  window.gtag!('set', 'developer_id.dZjgwMW', true);
  window.gtag!('js', new Date());
  window.gtag!('config', id, { send_page_view: false });
}
function loadGtm(id: string) {
  if (loaded.gtm) return; loaded.gtm = true;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtm.js?id=${id}`; document.head.appendChild(s);
}
function loadTiktok(id: string) {
  if (loaded.tiktok) return; loaded.tiktok = true;
  window.TiktokAnalyticsObject = 'ttq';
  const ttq = (window.ttq = window.ttq || ([] as unknown as Ttq));
  ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
  ttq.setAndDefer = (t, e) => { t[e] = (...args: unknown[]) => { (t as unknown as unknown[]).push([e, ...args]); }; };
  for (const m of ttq.methods) ttq.setAndDefer(ttq as unknown as Record<string, unknown>, m);
  ttq.load = (e: string, n?: unknown) => {
    const r = 'https://analytics.tiktok.com/i18n/pixel/events.js';
    ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._t = ttq._t || {}; ttq._t[e] = Date.now(); ttq._o = ttq._o || {}; ttq._o[e] = n || {};
    const s = document.createElement('script'); s.async = true; s.src = `${r}?sdkid=${e}&lib=ttq`; document.head.appendChild(s);
  };
  ttq.load(id);
}
function loadCustom(head: string, body: string) {
  if (loaded.custom) return; loaded.custom = true;
  const add = (html: string, target: HTMLElement) => { if (!html.trim()) return; const range = document.createRange(); range.selectNode(target); target.appendChild(range.createContextualFragment(html)); };
  add(head, document.head); add(body, document.body);
}

async function refresh() {
  if (!cfg) return;
  const prevAds = perm.advertising;
  perm.analytics = await allowedFor('analytics');
  perm.advertising = await allowedFor('advertising');
  const tags = activeTags(cfg);
  // "Ask every visitor": until they answer, Google tags and Lovable analytics hold back too.
  if (cfg.consentMode === 'everyone') for (const p of PURPOSES) if (readChoice(p) === null) applySignals(p, 'denied');
  if (perm.advertising) {
    if (tags.meta) { loadPixel(cfg.metaPixelId); window.fbq?.('consent', 'grant'); }
    if (tags.tiktok) loadTiktok(cfg.tiktokPixelId);
    if (tags.gtm) loadGtm(cfg.gtmId);
    if (tags.custom) loadCustom(cfg.headScript, cfg.bodyScript);
    rememberClickIds();
  } else {
    window.fbq?.('consent', 'revoke');
    // Tag Manager, TikTok and custom scripts can't be unloaded: reload so a refusal applies at once.
    if (prevAds && (loaded.gtm || loaded.tiktok || loaded.custom)) location.reload();
  }
  if (perm.analytics && tags.ga4) loadGa(cfg.ga4Id);
  // A newly permitted Pixel needs a current page event; never replay blocked shopping events.
  if (ready && !prevAds && perm.advertising && tags.meta) fb('PageView', {});
}

let unsubscribe: (() => void) | null = null;
export async function initTracking(settings: TrackingSettings) {
  cfg = settings;
  await refresh();
  unsubscribe?.();
  unsubscribe = onConsentChange(() => { void refresh(); });
  ready = true;
  const q = pending; pending = []; q.forEach((f) => f());
}

/* ---- click IDs (only stored once advertising is allowed) ---- */
const cookie = (name: string) => document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
function rememberClickIds() {
  try {
    const q = new URLSearchParams(location.search);
    const fbclid = q.get('fbclid'); const ttclid = q.get('ttclid');
    if (fbclid) sessionStorage.setItem('cz-fbc', `fb.1.${Date.now()}.${fbclid.slice(0, 200)}`);
    if (ttclid) sessionStorage.setItem('cz-ttclid', ttclid.slice(0, 200));
  } catch { /* ignore */ }
}
function clickIds() {
  let fbc: string | undefined, ttclid: string | undefined;
  try { fbc = sessionStorage.getItem('cz-fbc') ?? undefined; ttclid = sessionStorage.getItem('cz-ttclid') ?? undefined; } catch { /* ignore */ }
  return { fbp: cookie('_fbp'), fbc: cookie('_fbc') ?? fbc, ttclid, ttp: cookie('_ttp') };
}

/* ---- event helpers ---- */
export type TrackItem = { id: string; name: string; price: number; quantity: number; category?: string | undefined; variantId?: string | undefined };
const newEventId = (p: string) => `${p}-${crypto.randomUUID()}`;
const gaItems = (items: TrackItem[]) => items.map((i) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.quantity, ...(i.category ? { item_category: i.category } : {}) }));
const fbData = (items: TrackItem[], value: number) => ({
  value, currency: 'BDT', content_type: 'product', content_ids: items.map((i) => i.id),
  contents: items.map((i) => ({ id: i.id, quantity: i.quantity, item_price: i.price })), num_items: items.reduce((n, i) => n + i.quantity, 0),
  ...(items.length === 1 ? { content_name: items[0]!.name, ...(items[0]!.category ? { content_category: items[0]!.category } : {}) } : {}),
});
const ttData = (items: TrackItem[], value: number) => ({ value, currency: 'BDT', content_type: 'product', contents: items.map((i) => ({ content_id: i.id, content_name: i.name, quantity: i.quantity, price: i.price })) });

function fb(event: string, data: Record<string, unknown>, eventID?: string) {
  if (cfg && activeTags(cfg).meta && loaded.meta && perm.advertising && readChoice('advertising') !== 'denied') window.fbq?.('track', event, data, eventID ? { eventID } : undefined);
}
function tt(event: string, data: Record<string, unknown>, eventId?: string) {
  if (cfg && activeTags(cfg).tiktok && loaded.tiktok && perm.advertising) window.ttq?.track(event, data, eventId ? { event_id: eventId } : undefined);
}
function ga(event: string, data: Record<string, unknown>) {
  if (cfg && activeTags(cfg).ga4 && loaded.ga4 && perm.analytics) window.gtag?.('event', event, data);
}
/** Google Tag Manager e-commerce schema. */
function dl(event: string, ecommerce?: Record<string, unknown>, extra?: Record<string, unknown>) {
  if (!(loaded.gtm && perm.advertising)) return;
  if (ecommerce) window.dataLayer!.push({ ecommerce: null });
  window.dataLayer!.push({ event, ...(ecommerce ? { ecommerce } : {}), ...extra });
}
function server(event: 'AddToCart' | 'InitiateCheckout' | 'Purchase' | 'Lead', eventId: string, extra: { items?: TrackItem[]; orderId?: string; receiptToken?: string }) {
  if (!cfg || !perm.advertising || readChoice('advertising') === 'denied' || !(cfg.metaServerEnabled || cfg.tiktokServerEnabled)) return;
  const ids = clickIds();
  void sendServerEvent({ data: {
    event, eventId, url: location.href.split('#')[0]!.slice(0, 500),
    items: (extra.items ?? []).filter((i) => /^[0-9a-f-]{36}$/i.test(i.id)).map((i) => ({ productId: i.id, ...(i.variantId ? { variantId: i.variantId } : {}), quantity: i.quantity })),
    ...(extra.orderId ? { orderId: extra.orderId } : {}), ...(extra.receiptToken ? { receiptToken: extra.receiptToken } : {}),
    ...(ids.fbp ? { fbp: ids.fbp } : {}), ...(ids.fbc ? { fbc: ids.fbc } : {}), ...(ids.ttclid ? { ttclid: ids.ttclid } : {}), ...(ids.ttp ? { ttp: ids.ttp } : {}),
    adConsent: true, explicitConsent: readChoice('advertising') === 'granted',
  } }).catch(() => undefined);
}

export const track = {
  pageView(path: string) {
    if (later(() => track.pageView(path))) return;
    fb('PageView', {}); if (loaded.tiktok && perm.advertising) window.ttq?.page();
    ga('page_view', { page_path: path, page_location: location.href, page_title: document.title });
    dl('page_view', undefined, { page_path: path });
  },
  viewContent(item: TrackItem) {
    if (later(() => track.viewContent(item))) return;
    const id = newEventId('view');
    fb('ViewContent', fbData([item], item.price), id); tt('ViewContent', ttData([item], item.price), id);
    ga('view_item', { currency: 'BDT', value: item.price, items: gaItems([item]) });
    dl('view_item', { currency: 'BDT', value: item.price, items: gaItems([item]) });
  },
  addToCart(item: TrackItem) {
    if (later(() => track.addToCart(item))) return;
    const id = newEventId('cart'); const v = item.price * item.quantity;
    fb('AddToCart', fbData([item], v), id); tt('AddToCart', ttData([item], v), id);
    ga('add_to_cart', { currency: 'BDT', value: v, items: gaItems([item]) });
    dl('add_to_cart', { currency: 'BDT', value: v, items: gaItems([item]) });
    server('AddToCart', id, { items: [item] });
  },
  initiateCheckout(items: TrackItem[], value: number) {
    if (later(() => track.initiateCheckout(items, value))) return;
    const id = newEventId('checkout');
    fb('InitiateCheckout', fbData(items, value), id); tt('InitiateCheckout', ttData(items, value), id);
    ga('begin_checkout', { currency: 'BDT', value, items: gaItems(items) });
    dl('begin_checkout', { currency: 'BDT', value, items: gaItems(items) });
    server('InitiateCheckout', id, { items });
  },
  /** Landing-page order forms. */
  lead(items: TrackItem[], value: number) {
    if (later(() => track.lead(items, value))) return;
    const id = newEventId('lead');
    fb('Lead', fbData(items, value), id); tt('SubmitForm', ttData(items, value), id);
    ga('generate_lead', { currency: 'BDT', value, items: gaItems(items) });
    dl('generate_lead', { currency: 'BDT', value, items: gaItems(items) });
    server('Lead', id, { items });
  },
  /** Fires once per order, even if the confirmation page is reloaded. Same event_id as the server copy. */
  purchase(orderId: string, value: number, receiptToken?: string, items: TrackItem[] = []) {
    const key = `comfort-z-tracked-${orderId}`;
    try { if (localStorage.getItem(key)) return; } catch { /* ignore */ }
    if (later(() => track.purchase(orderId, value, receiptToken, items))) return;
    if (!cfg) return;
    const tags = activeTags(cfg);
    const adsAllowed = perm.advertising && readChoice('advertising') !== 'denied';
    const hasDestination = (adsAllowed && (tags.meta || tags.tiktok || tags.gtm || (cfg.metaServerEnabled && !!cfg.metaPixelId) || (cfg.tiktokServerEnabled && !!cfg.tiktokPixelId))) || (perm.analytics && tags.ga4);
    // A consent-blocked or unconfigured event is not a dispatched purchase.
    if (!hasDestination) return;
    const id = `purchase-${orderId}`;
    fb('Purchase', { ...fbData(items, value), content_ids: items.length ? items.map((i) => i.id) : [orderId], order_id: orderId }, id);
    tt('CompletePayment', { ...ttData(items, value), order_id: orderId }, id);
    ga('purchase', { transaction_id: orderId, currency: 'BDT', value, items: gaItems(items) });
    dl('purchase', { transaction_id: orderId, currency: 'BDT', value, items: gaItems(items) });
    server('Purchase', id, { orderId, ...(receiptToken ? { receiptToken } : {}) });
    try { localStorage.setItem(key, '1'); } catch { /* ignore */ }
  },
};
