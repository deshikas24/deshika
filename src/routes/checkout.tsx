import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { track } from '@/lib/tracking';
import { Copy, Banknote, Loader2, ArrowRight, Truck, Smartphone } from 'lucide-react';
import { z } from 'zod';
import { catalogQuery, shippingQuery } from '@/lib/catalog.queries';
import { AREA_LABELS, PAYMENT_LABELS, shippingFee, enabledMethods, paymentFee } from '@/lib/shipping';
import { toast } from 'sonner';
import { catalogHead, formatBDT } from '@/lib/catalog';
import { customerSchema, CHECKOUT_KEY, type Customer } from '@/lib/checkout';
import { placeOrder, checkCoupon } from '@/lib/orders.functions';
import { useCartProducts, EmptyCart } from '@/components/CartContents';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CatalogError } from '@/components/CatalogGrid';

export const Route = createFileRoute('/checkout')({ staticData: { sitemap: false },
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(catalogQuery), context.queryClient.ensureQueryData(shippingQuery)]),
  head: () => catalogHead('/checkout', 'Checkout', 'Complete your Comfort Z order with Cash on Delivery.', { noindex: true }),
  errorComponent: CatalogError,
  component: CheckoutPage,
});
const attemptSchema = z.object({ checkoutKey: z.string().uuid(), receiptToken: z.string().uuid(), signature: z.string() });
function CheckoutPage() {
  const { data } = useSuspenseQuery(catalogQuery);
  const cart = useCartProducts(data);
  const submitOrder = useServerFn(placeOrder);
  const navigate = useNavigate();
  const queryClient = Route.useRouteContext().queryClient;
  const { data: shipping } = useSuspenseQuery(shippingQuery);
  const [customer, setCustomer] = useState<Customer>({ name: '', phone: '', address: '', city: '', deliveryArea: 'inside_dhaka', paymentMethod: enabledMethods(shipping)[0] ?? 'cash_on_delivery', transactionId: '', senderNumber: '' });
  const methods = enabledMethods(shipping);
  const deliveryFee = shippingFee(shipping, customer.deliveryArea);
  const applyCoupon = useServerFn(checkCoupon);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const cartSignature = JSON.stringify(cart.items);
  const appliedFor = useRef('');
  if (coupon && appliedFor.current !== cartSignature) { appliedFor.current = ''; setCoupon(null); setCouponError('Your cart changed. Please apply the coupon again.'); }
  const discount = coupon ? Math.min(coupon.discount, cart.subtotal) : 0;
  async function onApplyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code) { setCouponError('Enter a coupon code.'); return; }
    setCouponBusy(true); setCouponError('');
    try {
      const r = await applyCoupon({ data: { code, items: cart.items } });
      if (r.ok) { appliedFor.current = cartSignature; setCoupon({ code: r.code, discount: r.discount }); } else { setCoupon(null); setCouponError(r.error); }
    } catch { setCouponError('Could not check this coupon. Please try again.'); } finally { setCouponBusy(false); }
  }
  const payFee = paymentFee(shipping, customer.paymentMethod, cart.subtotal - discount + deliveryFee);
  const grandTotal = cart.subtotal - discount + deliveryFee + payFee;
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (checkoutTracked.current || !cart.lines.length || cart.lines.some(l => !l.product)) return;
    checkoutTracked.current = true;
    track.initiateCheckout(cart.lines.map(l => ({ id: l.productId, name: l.product!.name, price: l.price, quantity: l.quantity, variantId: l.variantId ?? undefined })), cart.subtotal);
  }, [cart.lines, cart.subtotal]);
  const isNagad = customer.paymentMethod === 'nagad';
  const payNumber = isNagad ? shipping.nagadNumber : shipping.bkashNumber;
  const payType = (isNagad ? shipping.nagadType : shipping.bkashType) === 'merchant' ? 'Merchant' : 'Personal';
  const payNote = isNagad ? shipping.nagadNote : shipping.bkashNote;
  const copyNumber = () => { void navigator.clipboard?.writeText(payNumber).then(() => toast.success('Number copied.'), () => toast.error('Could not copy. Please copy it by hand.')); };
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const attemptRef = useRef<z.infer<typeof attemptSchema> | null>(null);
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || !cart.ready) return;
    const parsed = customerSchema.safeParse({ ...(customer.paymentMethod === 'cash_on_delivery' ? { ...customer, transactionId: undefined, senderNumber: undefined } : customer), couponCode: coupon?.code });
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map(i => [String(i.path[0]), i.message]))); return; }
    setErrors({}); setError('');
    if (!cart.items.length || cart.invalid) { setError('Review your cart before placing your order.'); return; }
    lock.current = true; setBusy(true);
    try {
      const signature = JSON.stringify({ customer: parsed.data, items: cart.items });
      let previous = attemptRef.current;
      try { const stored = attemptSchema.safeParse(JSON.parse(localStorage.getItem(CHECKOUT_KEY) ?? 'null')); if (stored.success) previous = stored.data; } catch { /* In-memory retry remains available. */ }
      const attempt = previous?.signature === signature ? previous : { checkoutKey: crypto.randomUUID(), receiptToken: crypto.randomUUID(), signature };
      attemptRef.current = attempt;
      // Persist retry credentials before the request, so a lost response can be retried safely.
      localStorage.setItem(CHECKOUT_KEY, JSON.stringify(attempt));
      const result = await submitOrder({ data: { customer: parsed.data, items: cart.items, checkoutKey: attempt.checkoutKey, receiptToken: attempt.receiptToken } });
      localStorage.setItem(`comfort-z-receipt-${result.orderId}`, attempt.receiptToken);
      cart.clear();
      localStorage.removeItem(CHECKOUT_KEY);
      void queryClient.invalidateQueries({ queryKey: ['catalog'] });
      await navigate({ to: '/order-success/$orderId', params: { orderId: result.orderId } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your order could not be placed. Please try again.');
      void queryClient.invalidateQueries({ queryKey: ['catalog'] });
    } finally { lock.current = false; setBusy(false); }
  }
  const field = (name: 'name' | 'phone' | 'city', label: string, maxLength: number, autoComplete: string) => <div><label htmlFor={name} className="mb-2 block text-sm font-semibold">{label}</label><Input id={name} name={name} value={customer[name]} maxLength={maxLength} autoComplete={autoComplete} type={name === 'phone' ? 'tel' : 'text'} required aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} onChange={e => setCustomer(c => ({ ...c, [name]: e.target.value }))} className="h-12" />{errors[name] && <p id={`${name}-error`} className="mt-2 text-xs text-destructive">{errors[name]}</p>}</div>;
  return <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"><Link to="/cart" className="text-sm text-muted-foreground">← Back to cart</Link><h1 className="mt-5 text-3xl font-bold">Checkout</h1>
    {!cart.ready ? <p className="py-12">Loading your cart…</p> : !cart.items.length ? <EmptyCart /> : <form onSubmit={onSubmit} className="mt-9 grid gap-12 lg:grid-cols-[1fr_360px]">
      <fieldset disabled={busy} className="min-w-0"><h2 className="mb-6 text-xl font-semibold">Delivery details</h2><div className="grid gap-5 sm:grid-cols-2">{field('name', 'Full name', 100, 'name')}{field('phone', 'Phone number', 16, 'tel')}<div className="sm:col-span-2"><label htmlFor="address" className="mb-2 block text-sm font-semibold">Full address</label><Textarea id="address" required minLength={5} maxLength={1000} autoComplete="street-address" value={customer.address} onChange={e => setCustomer(c => ({ ...c, address: e.target.value }))} aria-invalid={!!errors['address']} className="min-h-28" />{errors['address'] && <p className="mt-2 text-xs text-destructive">{errors['address']}</p>}</div>{field('city', 'City / District', 100, 'address-level2')}</div>
        <h2 className="mb-5 mt-10 text-xl font-semibold">Delivery area</h2>
        <div className="grid gap-3 sm:grid-cols-2">{(['inside_dhaka', 'outside_dhaka'] as const).map(a => <label key={a} className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-4 ${customer.deliveryArea === a ? 'border-primary bg-primary/5' : 'border-border'}`}><span className="flex items-center gap-3"><input type="radio" name="deliveryArea" value={a} checked={customer.deliveryArea === a} onChange={() => setCustomer(c => ({ ...c, deliveryArea: a }))} className="accent-primary" /><Truck className="size-5 text-brand-deep" /><span className="text-sm font-semibold">{AREA_LABELS[a]}</span></span><span className="text-sm text-muted-foreground">{formatBDT(shippingFee(shipping, a))}</span></label>)}</div>
        <h2 className="mb-5 mt-10 text-xl font-semibold">Payment method</h2>
        <div className="grid gap-3 sm:grid-cols-3">{methods.length === 0 && <p className="text-sm text-destructive sm:col-span-3">No payment methods are available right now. Please contact us.</p>}{methods.map(m => <label key={m} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 ${customer.paymentMethod === m ? 'border-primary bg-primary/5' : 'border-border'}`}><input type="radio" name="paymentMethod" value={m} checked={customer.paymentMethod === m} onChange={() => setCustomer(c => ({ ...c, paymentMethod: m }))} className="accent-primary" />{m === 'cash_on_delivery' ? <Banknote className="size-5 text-brand-deep" /> : <Smartphone className="size-5 text-brand-deep" />}<span className="text-sm font-semibold">{PAYMENT_LABELS[m]}</span></label>)}</div>
        {customer.paymentMethod === 'cash_on_delivery' ? <p className="mt-3 whitespace-pre-line text-xs text-muted-foreground">{shipping.codNote || 'Pay when your order arrives.'}</p> : <div className="mt-4 rounded-lg border border-primary/40 bg-primary/5 p-5"><p className="text-sm">Send money to this {PAYMENT_LABELS[customer.paymentMethod]} {payType} number:</p><div className="mt-2 flex flex-wrap items-center gap-2"><strong className="text-lg tracking-wide">{payNumber}</strong><Button type="button" variant="outline" size="sm" onClick={copyNumber}><Copy />Copy</Button></div>{payNote && <p className="mt-2 whitespace-pre-line text-xs text-muted-foreground">{payNote}</p>}<p className="mt-2 text-xs text-muted-foreground">Amount to send: <strong>{formatBDT(grandTotal)}</strong></p><div className="mt-4 grid gap-4 sm:grid-cols-2"><div><label htmlFor="senderNumber" className="mb-2 block text-sm font-semibold">{PAYMENT_LABELS[customer.paymentMethod]} number you paid from</label><Input id="senderNumber" type="tel" inputMode="numeric" placeholder="01XXXXXXXXX" value={customer.senderNumber ?? ''} maxLength={11} autoComplete="tel" aria-invalid={!!errors['senderNumber']} onChange={e => setCustomer(c => ({ ...c, senderNumber: e.target.value.replace(/\D/g, '') }))} className="h-12" />{errors['senderNumber'] && <p className="mt-2 text-xs text-destructive">{errors['senderNumber']}</p>}</div><div><label htmlFor="transactionId" className="mb-2 block text-sm font-semibold">{PAYMENT_LABELS[customer.paymentMethod]} Transaction ID</label><Input id="transactionId" value={customer.transactionId ?? ''} maxLength={40} autoComplete="off" aria-invalid={!!errors['transactionId']} onChange={e => setCustomer(c => ({ ...c, transactionId: e.target.value }))} className="h-12" />{errors['transactionId'] && <p className="mt-2 text-xs text-destructive">{errors['transactionId']}</p>}</div></div></div>}
      </fieldset>
      <aside className="self-start border-t pt-6 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0"><h2 className="text-xl font-semibold">Your order</h2><div className="mt-6 space-y-5">{cart.lines.map(l => <div key={l.key} className="flex justify-between gap-4 text-sm"><span className="min-w-0">{l.product?.name ?? 'Unavailable item'}<span className="mt-1 block text-xs text-muted-foreground">{l.label && `${l.label} · `}Quantity: {l.quantity}</span></span><span className="shrink-0">{formatBDT(l.price * l.quantity)}</span></div>)}</div><div className="mt-7 space-y-2 border-t pt-6 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{formatBDT(cart.subtotal)}</span></div><div className="flex justify-between"><span>Delivery ({AREA_LABELS[customer.deliveryArea]})</span><span>{formatBDT(deliveryFee)}</span></div>{payFee > 0 && <div className="flex justify-between"><span>bKash fee ({shipping.bkashFeePercent}%)</span><span>{formatBDT(payFee)}</span></div>}{coupon && <div className="flex justify-between text-primary"><span>Discount ({coupon.code})</span><span>−{formatBDT(discount)}</span></div>}</div><div className="mt-4 flex justify-between border-t pt-4 text-lg font-bold"><span>Total</span><span>{formatBDT(grandTotal)}</span></div>
        <div className="mt-6"><label htmlFor="coupon" className="mb-2 block text-sm font-semibold">Coupon code</label>{coupon ? <div className="flex items-center justify-between rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-sm"><span><strong>{coupon.code}</strong> applied</span><button type="button" className="text-xs underline" onClick={() => { setCoupon(null); setCouponInput(''); }}>Remove</button></div> : <div className="flex gap-2"><Input id="coupon" value={couponInput} maxLength={30} autoComplete="off" onChange={e => setCouponInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void onApplyCoupon(); } }} className="uppercase" /><Button type="button" variant="outline" disabled={couponBusy || busy} onClick={() => void onApplyCoupon()}>{couponBusy ? <Loader2 className="animate-spin" /> : 'Apply'}</Button></div>}{couponError && <p role="alert" className="mt-2 text-xs text-destructive">{couponError}</p>}</div>
        {cart.invalid && <p role="alert" className="mt-4 text-sm text-destructive">An item is unavailable. <Link to="/cart" className="underline">Review your cart</Link>.</p>}{error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}<Button type="submit" disabled={busy || cart.invalid || methods.length === 0} className="mt-7 h-12 w-full">{busy ? <><Loader2 className="animate-spin" />Placing order…</> : <>Place Order<ArrowRight /></>}</Button>
      </aside>
    </form>}
  </section>;
}