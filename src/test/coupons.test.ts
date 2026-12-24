import { describe, expect, it } from 'vitest';
import { couponStatus, validateCoupon } from '@/lib/coupons';

const base = { code: 'eid10', discountType: 'percentage' as const, discountValue: '10', minOrder: '', expiresAt: '' };
describe('coupons', () => {
  it('uppercases codes', () => { const r = validateCoupon(base); expect(r.ok && r.value.code).toBe('EID10'); });
  it('rejects percentages over 100', () => { expect(validateCoupon({ ...base, discountValue: '101' }).ok).toBe(false); });
  it('rejects zero discount', () => { expect(validateCoupon({ ...base, discountValue: '0' }).ok).toBe(false); });
  it('keeps optional min order empty as null', () => { const r = validateCoupon(base); expect(r.ok && r.value.min_order_amount).toBeNull(); });
  it('marks past expiry as expired', () => { expect(couponStatus({ is_active: true, expires_at: '2020-01-01T00:00:00Z' })).toBe('Expired'); });
});
