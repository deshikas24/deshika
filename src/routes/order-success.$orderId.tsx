import { PAYMENT_LABELS } from '@/lib/shipping';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useState } from 'react';
import { Check, ShoppingBag } from 'lucide-react';
import { catalogHead, formatBDT } from '@/lib/catalog';
import { getOrderReceipt } from '@/lib/orders.functions';
import { receiptSchema } from '@/lib/checkout';
import { Button } from '@/components/ui/button';
import { track } from '@/lib/tracking';

export const Route = createFileRoute('/order-success/$orderId')({ staticData: { sitemap: false },
  head: ({ params }) => catalogHead(`/order-success/${params.orderId}`, 'Order confirmation', 'Your Comfort Z order confirmation.', { noindex: true }),
  component: OrderSuccessPage,
});
function OrderSuccessPage() {
  const { orderId } = Route.useParams();
  const fetchReceipt = useServerFn(getOrderReceipt);
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof getOrderReceipt>>>(null);
  const [state, setState] = useState('loading');
  useEffect(() => {
    let active = true;
    async function load() {
      setState('loading'); setReceipt(null);
      try {
        const parsed = receiptSchema.safeParse({ orderId, receiptToken: localStorage.getItem(`comfort-z-receipt-${orderId}`) });
        if (!parsed.success) { if (active) setState('unavailable'); return; }
        const result = await fetchReceipt({ data: parsed.data });
        if (active) { setReceipt(result); setState(result ? 'success' : 'unavailable'); if (result) track.purchase(result.order_id, Number(result.total), parsed.success ? parsed.data.receiptToken : undefined); }
      } catch { if (active) setState('error'); }
    }
    void load(); return () => { active = false; };
  }, [orderId, fetchReceipt]);
  return <section className="mx-auto max-w-2xl px-4 py-16 text-center sm:py-24">
    {state === 'loading' ? <p role="status">Loading your confirmation…</p> : receipt ? <><div className="mx-auto flex size-16 items-center justify-center rounded-full bg-secondary text-brand-deep"><Check className="size-8" /></div><h1 className="mt-7 text-3xl font-bold">Thank you for your order!</h1><p className="mt-4 text-muted-foreground">Your Comfort Z order has been placed successfully.</p><div className="mt-8 border-y py-7"><p className="text-xs font-semibold uppercase text-muted-foreground">Order ID</p><p className="mt-3 break-all font-mono text-sm">{receipt.order_id}</p><p className="mt-5 font-semibold">{formatBDT(receipt.total)} · {PAYMENT_LABELS[receipt.payment_method] ?? receipt.payment_method}</p><p className="mt-2 text-sm text-muted-foreground">Status: {receipt.status}</p></div></> : <><h1 className="text-2xl font-bold">{state === 'error' ? 'Confirmation could not be loaded' : 'Confirmation unavailable'}</h1><p className="mt-4 text-muted-foreground">{state === 'error' ? 'Refresh this page to try again.' : 'Open this confirmation in the browser where you placed your order.'}</p></>}
    <Button asChild className="mt-8"><Link to="/shop"><ShoppingBag />Continue shopping</Link></Button>
  </section>;
}