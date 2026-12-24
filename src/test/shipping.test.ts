import { describe, expect, it } from 'vitest';
import { DEFAULT_SHIPPING, normalizeShipping, shippingFee } from '@/lib/shipping';
describe('shipping charges', () => {
  it('defaults to 70 BDT inside Dhaka', () => { expect(shippingFee(DEFAULT_SHIPPING, 'inside_dhaka')).toBe(70); });
  it('defaults to 130 BDT outside Dhaka', () => { expect(shippingFee(DEFAULT_SHIPPING, 'outside_dhaka')).toBe(130); });
  it('uses admin-saved charges and numbers', () => { const s = normalizeShipping({ insideDhaka: 80, outsideDhaka: 150, bkashNumber: '01711111111' }); expect(s.insideDhaka).toBe(80); expect(s.outsideDhaka).toBe(150); expect(s.bkashNumber).toBe('01711111111'); expect(s.nagadNumber).toBe('01897174887'); });
  it('ignores negative charges', () => { expect(normalizeShipping({ insideDhaka: -5 }).insideDhaka).toBe(70); });
});
