import { describe, expect, it } from 'vitest';
import { addCartItem, updateCartQuantity, readCart, checkoutSchema, customerSchema } from '@/lib/checkout';

const id = '11111111-1111-4111-8111-111111111111';
const customer = { name: 'Test Customer', phone: '01712345678', address: '12 Test Road', city: 'Dhaka', deliveryArea: 'inside_dhaka', paymentMethod: 'cash_on_delivery' };
describe('cart rules', () => {
  it('adds an item and combines repeated additions', () => { expect(addCartItem(addCartItem([], id, 5), id, 5)).toEqual([{ productId: id, quantity: 2 }]); });
  it('updates quantities without exceeding available stock', () => { expect(updateCartQuantity([{ productId: id, quantity: 1 }], id, 20, 3)[0]?.quantity).toBe(3); });
  it('does not add out of stock products', () => { expect(addCartItem([], id, 0)).toEqual([]); });
  it('reads saved items on refresh', () => { expect(readCart(JSON.stringify([{ productId: id, quantity: 4 }]))).toEqual([{ productId: id, quantity: 4 }]); });
  it('rejects corrupt or manipulated saved quantities', () => { expect(readCart(JSON.stringify([{ productId: id, quantity: -2 }]))).toEqual([]); expect(readCart('broken')).toEqual([]); });
});
describe('checkout validation', () => {
  it('requires name, phone, address and city/district', () => { for (const key of ['name', 'phone', 'address', 'city']) expect(customerSchema.safeParse({ ...customer, [key]: '' }).success).toBe(false); });
  it('accepts COD, bKash and Nagad only', () => { expect(customerSchema.safeParse(customer).success).toBe(true); expect(customerSchema.safeParse({ ...customer, paymentMethod: 'card' }).success).toBe(false); });
  it('requires a transaction ID for bKash and Nagad', () => { expect(customerSchema.safeParse({ ...customer, paymentMethod: 'bkash' }).success).toBe(false); expect(customerSchema.safeParse({ ...customer, paymentMethod: 'nagad', transactionId: '8N7A6B5C4D', senderNumber: '01712345678' }).success).toBe(true); });
  it('rejects an empty order', () => { expect(checkoutSchema.safeParse({ customer, items: [], checkoutKey: id, receiptToken: id }).success).toBe(false); });
  it('rejects caller supplied owners and prices', () => {
    const input = { customer, items: [{ productId: id, quantity: 1 }], checkoutKey: id, receiptToken: id };
    expect(checkoutSchema.safeParse(input).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...input, userId: id }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...input, items: [{ productId: id, quantity: 1, price: 1 }] }).success).toBe(false);
  });
  it('rejects duplicate product lines and fractional quantities', () => {
    const input = { customer, items: [{ productId: id, quantity: 1 }, { productId: id, quantity: 1 }], checkoutKey: id, receiptToken: id };
    expect(checkoutSchema.safeParse(input).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...input, items: [{ productId: id, quantity: 1.5 }] }).success).toBe(false);
  });
});