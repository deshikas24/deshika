import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader, setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { checkoutSchema, receiptSchema } from './checkout';

export const placeOrder = createServerFn({ method: 'POST' }).inputValidator(checkoutSchema).handler(async ({ data }) => {
  setResponseHeader('Cache-Control', 'no-store');
  const authorization = getRequestHeader('authorization');
  const { supabaseAdmin } = await import('@/lib/supabase/client.server');
  let userId: string | null = null;
  if (authorization) {
    const match = /^Bearer (\S+)$/i.exec(authorization);
    if (!match?.[1]) throw new Error('Please sign in again before placing your order.');
    const result = await supabaseAdmin.auth.getUser(match[1]);
    if (result.error || !result.data.user) throw new Error('Please sign in again before placing your order.');
    userId = result.data.user.id;
  }
  const result = await supabaseAdmin.rpc('place_store_order', { p_customer: data.customer, p_items: data.items, p_checkout_key: data.checkoutKey, p_receipt_token: data.receiptToken, ...(userId ? { p_user_id: userId } : {}) });
  if (result.error || !result.data) {
    const couponError = /Coupon invalid: (.*)/.exec(result.error?.message ?? '')?.[1];
    if (couponError) throw new Error(couponError);
    const stockError = result.error?.message.includes('stock has changed');
    throw new Error(stockError ? 'An item is no longer available in this quantity. Review your cart and try again.' : 'Your order could not be placed. Please try again; your cart has been kept.');
  }
  return { orderId: result.data };
});
export const getOrderReceipt = createServerFn({ method: 'POST' }).inputValidator(receiptSchema).handler(async ({ data }) => {
  setResponseHeader('Cache-Control', 'no-store');
  const { supabaseAdmin } = await import('@/lib/supabase/client.server');
  // The unguessable receipt token authorizes this narrow read; customer details are never returned.
  const result = await supabaseAdmin.rpc('read_store_receipt', { p_order_id: data.orderId, p_receipt_token: data.receiptToken });
  if (result.error) throw new Error('Your confirmation could not be loaded. Please try again.');
  return result.data?.[0] ?? null;
});
const couponCheckSchema = z.object({ code: z.string().trim().toUpperCase().min(1).max(30), items: checkoutSchema.shape.items }).strict();
// Shoppers can only check a code they typed; the coupon list itself stays admin-only.
export const checkCoupon = createServerFn({ method: 'POST' }).inputValidator(couponCheckSchema).handler(async ({ data }) => {
  setResponseHeader('Cache-Control', 'no-store');
  const { supabaseAdmin } = await import('@/lib/supabase/client.server');
  const ids = data.items.map(i => i.productId);
  const vids = data.items.flatMap(i => i.variantId ? [i.variantId] : []);
  const [{ data: products, error }, { data: variants, error: vErr }] = await Promise.all([
    supabaseAdmin.from('products').select('id, price').in('id', ids),
    vids.length ? supabaseAdmin.from('product_variants').select('id, price').in('id', vids) : Promise.resolve({ data: [] as { id: string; price: number | null }[], error: null }),
  ]);
  if (error || vErr) return { ok: false as const, error: 'Could not check this coupon. Please try again.' };
  const subtotal = data.items.reduce((sum, i) => sum + Number(variants?.find(v => v.id === i.variantId)?.price ?? products?.find(p => p.id === i.productId)?.price ?? 0) * i.quantity, 0);
  const result = await supabaseAdmin.rpc('check_coupon', { p_code: data.code, p_subtotal: subtotal });
  const row = result.data?.[0];
  if (result.error || !row) return { ok: false as const, error: 'Could not check this coupon. Please try again.' };
  if (row.error || !row.code) return { ok: false as const, error: row.error ?? 'This coupon code is not valid.' };
  return { ok: true as const, code: row.code, discount: Number(row.discount) };
});
