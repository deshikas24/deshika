export type DiscountType = 'percentage' | 'fixed';
export type CouponForm = { code: string; discountType: DiscountType; discountValue: string; minOrder: string; expiresAt: string };
export type CouponInput = { code: string; discount_type: DiscountType; discount_value: number; min_order_amount: number | null; expires_at: string | null; is_active: boolean };

export function validateCoupon(f: CouponForm): { ok: true; value: CouponInput } | { ok: false; error: string } {
  const code = f.code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return { ok: false, error: 'Code must be 3–30 letters, numbers, - or _.' };
  const value = Number(f.discountValue);
  if (f.discountValue.trim() === '' || !Number.isFinite(value) || value <= 0) return { ok: false, error: 'Discount value must be more than 0.' };
  if (f.discountType === 'percentage' && value > 100) return { ok: false, error: 'A percentage discount cannot be more than 100.' };
  if (value > 10_000_000) return { ok: false, error: 'Discount value is too large.' };
  let min: number | null = null;
  if (f.minOrder.trim() !== '') { min = Number(f.minOrder); if (!Number.isFinite(min) || min < 0) return { ok: false, error: 'Minimum order must be 0 or more.' }; }
  let expires: string | null = null;
  if (f.expiresAt) { const d = new Date(f.expiresAt); if (Number.isNaN(d.getTime())) return { ok: false, error: 'Enter a valid expiry date.' }; expires = d.toISOString(); }
  return { ok: true, value: { code, discount_type: f.discountType, discount_value: value, min_order_amount: min, expires_at: expires, is_active: true } };
}

export function couponStatus(c: { is_active: boolean; expires_at: string | null }, now = new Date()): 'Active' | 'Inactive' | 'Expired' {
  if (c.expires_at && new Date(c.expires_at) <= now) return 'Expired';
  return c.is_active ? 'Active' : 'Inactive';
}
