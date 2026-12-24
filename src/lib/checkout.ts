import { z } from 'zod';

export const cartLineSchema = z.object({ productId: z.string().uuid(), variantId: z.string().uuid().optional(), quantity: z.number().int().min(1).max(999) }).strict();
/** One cart line per product + option (size/colour) combination. */
export const lineKey = (l: { productId: string; variantId?: string | undefined }) => `${l.productId}:${l.variantId ?? ''}`;
export const cartSchema = z.array(cartLineSchema).max(100).refine(lines => new Set(lines.map(lineKey)).size === lines.length, 'Duplicate products');
export type CartLine = z.infer<typeof cartLineSchema>;
export const customerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  phone: z.string().trim().regex(/^(\+?880|0)1[3-9]\d{8}$/, 'Enter a valid Bangladesh mobile number.'),
  address: z.string().trim().min(5, 'Enter your full delivery address.').max(1000),
  city: z.string().trim().min(1, 'Enter your city or district.').max(100),
  deliveryArea: z.enum(['inside_dhaka', 'outside_dhaka'], { message: 'Choose your delivery area.' }),
  paymentMethod: z.enum(['cash_on_delivery', 'bkash', 'nagad']),
  transactionId: z.string().trim().max(40).optional(),
  senderNumber: z.string().trim().max(11).optional(),
  couponCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, 'Enter a valid coupon code.').optional(),
}).strict().superRefine((c, ctx) => {
  if (c.paymentMethod !== 'cash_on_delivery' && !/^[A-Za-z0-9]{4,40}$/.test(c.transactionId ?? '')) ctx.addIssue({ code: 'custom', path: ['transactionId'], message: 'Enter the Transaction ID from your payment (letters and numbers).' });
  if (c.paymentMethod !== 'cash_on_delivery' && !/^01\d{9}$/.test(c.senderNumber ?? '')) ctx.addIssue({ code: 'custom', path: ['senderNumber'], message: 'Enter the 11-digit number you paid from, starting with 01.' });
});
export type Customer = z.infer<typeof customerSchema>;
export const checkoutSchema = z.object({
  customer: customerSchema,
  items: cartSchema.refine(items => items.length > 0, 'Your cart is empty.'),
  checkoutKey: z.string().uuid(),
  receiptToken: z.string().uuid(),
}).strict();
export const receiptSchema = z.object({ orderId: z.string().uuid(), receiptToken: z.string().uuid() }).strict();
export const CART_KEY = 'comfort-z-cart-v1';
export const CHECKOUT_KEY = 'comfort-z-checkout-v1';
export function readCart(value: string | null): CartLine[] {
  try { const result = cartSchema.safeParse(JSON.parse(value ?? '[]')); return result.success ? result.data : []; } catch { return []; }
}
export function addCartItem(lines: CartLine[], productId: string, stock: number, variantId?: string, quantity = 1): CartLine[] {
  const qty = Math.max(1, Math.min(999, Math.floor(quantity)));
  if (!z.string().uuid().safeParse(productId).success || (variantId && !z.string().uuid().safeParse(variantId).success) || !Number.isInteger(stock) || stock < 1) return lines;
  const key = lineKey({ productId, variantId });
  if (lines.some(l => lineKey(l) === key)) return lines.map(l => lineKey(l) === key ? { ...l, quantity: Math.min(l.quantity + qty, stock, 999) } : l);
  const initial = Math.min(qty, stock, 999);
  return lines.length >= 100 ? lines : [...lines, variantId ? { productId, variantId, quantity: initial } : { productId, quantity: initial }];
}
/** `key` is a product ID or a lineKey(); a bare product ID matches the line without an option. */
export function updateCartQuantity(lines: CartLine[], key: string, quantity: number, stock: number): CartLine[] {
  if (!Number.isInteger(quantity) || quantity < 1 || !Number.isInteger(stock) || stock < 1) return lines;
  const k = key.includes(':') ? key : `${key}:`;
  return lines.map(l => lineKey(l) === k ? { ...l, quantity: Math.min(quantity, stock, 999) } : l);
}
