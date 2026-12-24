export type DeliveryArea = 'inside_dhaka' | 'outside_dhaka';
export type PaymentMethod = 'cash_on_delivery' | 'bkash' | 'nagad';
export type AccountType = 'personal' | 'merchant';
export type ShippingSettings = {
  insideDhaka: number; outsideDhaka: number;
  codEnabled: boolean; codNote: string;
  bkashEnabled: boolean; bkashType: AccountType; bkashNumber: string; bkashNote: string; bkashFeePercent: number;
  nagadEnabled: boolean; nagadType: AccountType; nagadNumber: string; nagadNote: string;
};

export const SHIPPING_KEY = 'shipping';
export const DEFAULT_SHIPPING: ShippingSettings = {
  insideDhaka: 70, outsideDhaka: 130,
  codEnabled: true, codNote: 'Pay when your order arrives.',
  bkashEnabled: true, bkashType: 'personal', bkashNumber: '01897174887', bkashNote: '', bkashFeePercent: 0,
  nagadEnabled: true, nagadType: 'personal', nagadNumber: '01897174887', nagadNote: '',
};
export const PAYMENT_LABELS: Record<string, string> = { cash_on_delivery: 'Cash on Delivery', bkash: 'bKash', nagad: 'Nagad' };
export const AREA_LABELS: Record<string, string> = { inside_dhaka: 'Inside Dhaka', outside_dhaka: 'Outside Dhaka' };
export const PAYMENT_METHODS: PaymentMethod[] = ['cash_on_delivery', 'bkash', 'nagad'];

const fee = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100000 ? v : d);
const phone = (v: unknown, d: string) => (typeof v === 'string' && /^01[3-9]\d{8}$/.test(v) ? v : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const text = (v: unknown, d: string) => (typeof v === 'string' ? v.slice(0, 500) : d);
const type = (v: unknown): AccountType => (v === 'merchant' ? 'merchant' : 'personal');

export function normalizeShipping(raw: unknown): ShippingSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SHIPPING;
  const pct = r['bkashFeePercent'];
  return {
    insideDhaka: fee(r['insideDhaka'], d.insideDhaka), outsideDhaka: fee(r['outsideDhaka'], d.outsideDhaka),
    codEnabled: bool(r['codEnabled'], true), codNote: text(r['codNote'], d.codNote),
    bkashEnabled: bool(r['bkashEnabled'], true), bkashType: type(r['bkashType']), bkashNumber: phone(r['bkashNumber'], d.bkashNumber), bkashNote: text(r['bkashNote'], ''),
    bkashFeePercent: typeof pct === 'number' && pct >= 0 && pct <= 10 ? pct : 0,
    nagadEnabled: bool(r['nagadEnabled'], true), nagadType: type(r['nagadType']), nagadNumber: phone(r['nagadNumber'], d.nagadNumber), nagadNote: text(r['nagadNote'], ''),
  };
}

export function shippingFee(s: ShippingSettings, area: DeliveryArea) { return area === 'inside_dhaka' ? s.insideDhaka : s.outsideDhaka; }

export function enabledMethods(s: ShippingSettings): PaymentMethod[] {
  return PAYMENT_METHODS.filter(m => (m === 'cash_on_delivery' ? s.codEnabled : m === 'bkash' ? s.bkashEnabled : s.nagadEnabled));
}

/** bKash fee on (items − discount + delivery), rounded to whole taka — mirrors place_store_order. */
export function paymentFee(s: ShippingSettings, method: PaymentMethod, base: number) {
  return method === 'bkash' ? Math.round((base * s.bkashFeePercent) / 100) : 0;
}

export const isBdMobile = (v: string) => /^01\d{9}$/.test(v.trim());
