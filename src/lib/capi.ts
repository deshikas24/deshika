// Pure builders for Meta Conversions API and TikTok Events API payloads (no secrets, no I/O except hashing).
export type ServerEventName = 'AddToCart' | 'InitiateCheckout' | 'Purchase' | 'Lead' | 'PageView';
export type EventItem = { id: string; name: string; price: number; quantity: number; category?: string | undefined };
export type EventContext = {
  eventName: ServerEventName; eventId: string; eventTime: number; url: string;
  ip?: string | undefined; userAgent?: string | undefined;
  fbp?: string | undefined; fbc?: string | undefined; ttclid?: string | undefined; ttp?: string | undefined;
  /** Already SHA-256 hashed; only present when the visitor explicitly accepted advertising. */
  hashedPhone?: string | undefined; hashedEmail?: string | undefined;
  items: EventItem[]; value: number; orderId?: string | undefined;
};

/** Bangladeshi mobile number → +8801XXXXXXXXX, or null when it isn't one. */
export function normalizeBdPhone(raw: string | null | undefined): string | null {
  const d = (raw ?? '').replace(/\D/g, '');
  const local = d.startsWith('880') ? d.slice(2) : d.startsWith('88') ? d.slice(2) : d;
  return /^01[3-9]\d{8}$/.test(local) ? `+88${local}` : null;
}
export const normalizeEmail = (raw: string | null | undefined) => {
  const e = (raw ?? '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
};
export async function sha256(value: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** TikTok's standard name for a completed order. */
export const tiktokEventName = (e: ServerEventName) => (e === 'Purchase' ? 'CompletePayment' : e === 'Lead' ? 'SubmitForm' : e === 'PageView' ? 'Pageview' : e);

export function metaPayload(c: EventContext, testCode?: string) {
  const user_data: Record<string, unknown> = {};
  if (c.ip) user_data['client_ip_address'] = c.ip;
  if (c.userAgent) user_data['client_user_agent'] = c.userAgent;
  if (c.fbp) user_data['fbp'] = c.fbp;
  if (c.fbc) user_data['fbc'] = c.fbc;
  if (c.hashedPhone) user_data['ph'] = [c.hashedPhone];
  if (c.hashedEmail) user_data['em'] = [c.hashedEmail];
  const custom_data: Record<string, unknown> = {
    currency: 'BDT', value: c.value, content_type: 'product',
    content_ids: c.items.map((i) => i.id),
    contents: c.items.map((i) => ({ id: i.id, quantity: i.quantity, item_price: i.price })),
    num_items: c.items.reduce((n, i) => n + i.quantity, 0),
  };
  if (c.items.length === 1) { custom_data['content_name'] = c.items[0]!.name; if (c.items[0]!.category) custom_data['content_category'] = c.items[0]!.category; }
  if (c.orderId) custom_data['order_id'] = c.orderId;
  return {
    data: [{ event_name: c.eventName, event_time: c.eventTime, event_id: c.eventId, action_source: 'website', event_source_url: c.url, user_data, custom_data }],
    partner_agent: 'lovable',
    ...(testCode ? { test_event_code: testCode } : {}),
  };
}

export function tiktokPayload(c: EventContext, pixelCode: string, testCode?: string) {
  const user: Record<string, unknown> = {};
  if (c.ip) user['ip'] = c.ip;
  if (c.userAgent) user['user_agent'] = c.userAgent;
  if (c.ttclid) user['ttclid'] = c.ttclid;
  if (c.ttp) user['ttp'] = c.ttp;
  if (c.hashedPhone) user['phone'] = c.hashedPhone;
  if (c.hashedEmail) user['email'] = c.hashedEmail;
  return {
    event_source: 'web', event_source_id: pixelCode,
    ...(testCode ? { test_event_code: testCode } : {}),
    data: [{
      event: tiktokEventName(c.eventName), event_time: c.eventTime, event_id: c.eventId, user,
      page: { url: c.url },
      properties: {
        currency: 'BDT', value: c.value, content_type: 'product',
        contents: c.items.map((i) => ({ content_id: i.id, content_name: i.name, quantity: i.quantity, price: i.price, ...(i.category ? { content_category: i.category } : {}) })),
        ...(c.orderId ? { order_id: c.orderId } : {}),
      },
    }],
  };
}

/** Short, secret-free summary of a provider response for the admin log. */
export function summarizeResponse(text: string) {
  return text.replace(/access_token=[^&\s"]+/gi, 'access_token=***').replace(/\s+/g, ' ').slice(0, 300);
}
