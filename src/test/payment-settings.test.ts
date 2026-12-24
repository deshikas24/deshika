import { describe, it, expect } from 'vitest';
import { normalizeShipping, enabledMethods, paymentFee, DEFAULT_SHIPPING } from '@/lib/shipping';
import { customerSchema } from '@/lib/checkout';

describe('payment settings', () => {
  it('defaults delivery to 70 inside and 130 outside Dhaka', () => {
    const s = normalizeShipping({});
    expect([s.insideDhaka, s.outsideDhaka]).toEqual([70, 130]);
  });
  it('only lists switched-on methods', () => {
    expect(enabledMethods({ ...DEFAULT_SHIPPING, codEnabled: false })).toEqual(['bkash', 'nagad']);
  });
  it('adds bKash fee percent only for bKash', () => {
    const s = { ...DEFAULT_SHIPPING, bkashFeePercent: 1.85 };
    expect(paymentFee(s, 'bkash', 1000)).toBe(19);
    expect(paymentFee(s, 'nagad', 1000)).toBe(0);
  });
  it('requires an 11-digit sender number starting with 01 for bKash', () => {
    const base = { name: 'A', phone: '01712345678', address: 'House 1 Road 2', city: 'Dhaka', deliveryArea: 'inside_dhaka', paymentMethod: 'bkash', transactionId: 'ABC123' } as const;
    expect(customerSchema.safeParse({ ...base, senderNumber: '0171234567' }).success).toBe(false);
    expect(customerSchema.safeParse({ ...base, senderNumber: '01712345678' }).success).toBe(true);
  });
});
