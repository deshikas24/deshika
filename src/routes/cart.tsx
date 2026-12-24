import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ArrowRight, Minus, Plus, Trash2 } from 'lucide-react';
import { catalogQuery } from '@/lib/catalog.queries';
import { catalogHead, formatBDT } from '@/lib/catalog';
import { useCartProducts, EmptyCart } from '@/components/CartContents';
import { ProductImage } from '@/components/ProductImage';
import { Button } from '@/components/ui/button';
import { CatalogError } from '@/components/CatalogGrid';

export const Route = createFileRoute('/cart')({ staticData: { sitemap: false },
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: () => catalogHead('/cart', 'Your cart', 'Review your Comfort Z cart before Cash on Delivery checkout.', { noindex: true }),
  errorComponent: CatalogError,
  component: CartPage,
});
function CartPage() {
  const { data } = useSuspenseQuery(catalogQuery);
  const cart = useCartProducts(data);
  return <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
    <Link to="/shop" className="text-sm text-muted-foreground">← Continue shopping</Link>
    <h1 className="mt-5 text-3xl font-bold">Your cart <span className="text-muted-foreground">({cart.count})</span></h1>
    {!cart.ready ? <p className="py-12">Loading your cart…</p> : !cart.items.length ? <EmptyCart /> : <div className="mt-9 grid gap-12 lg:grid-cols-[1fr_340px]">
      <div>{cart.lines.map(line => <article key={line.key} className="flex gap-4 border-b py-6 first:pt-0 sm:gap-6">
        <div className="h-28 w-24 shrink-0 overflow-hidden rounded-lg bg-secondary"><ProductImage src={line.product?.images[0]} alt={line.product?.name ?? 'Unavailable product'} className="h-full w-full object-cover" /></div>
        <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold sm:text-base">{line.product ? <Link to="/product/$slug" params={{ slug: line.product.slug }}>{line.product.name}</Link> : 'Unavailable product'}</h2>{line.label && <p className="mt-1 text-xs text-muted-foreground">{line.label}</p>}
          <p className="mt-2 text-sm text-muted-foreground">{line.product ? formatBDT(line.price) : 'No longer available'}</p>
          {(!line.product || line.quantity > line.stock) && <p className="mt-2 text-xs text-destructive">{line.product && line.stock ? `Only ${line.stock} available. Reduce your quantity.` : 'Out of stock. Remove this item to continue.'}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3"><div className="flex h-9 items-center rounded-md border"><Button variant="ghost" size="icon" className="size-8" aria-label={`Decrease ${line.product?.name ?? 'item'} quantity`} disabled={line.quantity <= 1} onClick={() => cart.update(line.key, line.quantity - 1, line.stock)}><Minus className="size-3" /></Button><span className="w-9 text-center text-sm tabular-nums" aria-label="Quantity">{line.quantity}</span><Button variant="ghost" size="icon" className="size-8" aria-label={`Increase ${line.product?.name ?? 'item'} quantity`} disabled={!line.product || line.quantity >= Math.min(line.stock, 999)} onClick={() => cart.update(line.key, line.quantity + 1, line.stock)}><Plus className="size-3" /></Button></div><Button variant="ghost" size="icon" aria-label={`Remove ${line.product?.name ?? 'item'}`} onClick={() => cart.remove(line.key)}><Trash2 className="size-4" /></Button></div>
        </div><p className="text-sm font-semibold tabular-nums sm:text-base">{formatBDT(line.price * line.quantity)}</p>
      </article>)}</div>
      <aside className="self-start border-t pt-6 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0"><h2 className="text-xl font-semibold">Order summary</h2><div className="mt-6 flex justify-between text-sm"><span>Subtotal</span><span>{formatBDT(cart.subtotal)}</span></div><div className="my-6 flex justify-between border-t pt-6 font-bold"><span>Total</span><span>{formatBDT(cart.subtotal)}</span></div>
        {cart.invalid && <p role="alert" className="mb-4 text-sm text-destructive">Review unavailable items before checkout.</p>}
        <Button asChild={!cart.invalid} disabled={cart.invalid} className="h-12 w-full">{cart.invalid ? <span>Proceed to Checkout</span> : <Link to="/checkout">Proceed to Checkout<ArrowRight /></Link>}</Button><p className="mt-4 text-center text-xs text-muted-foreground">Delivery charge added at checkout · COD, bKash or Nagad</p>
      </aside>
    </div>}
    {cart.storageError && <p role="alert" className="mt-5 text-sm text-destructive">Your browser cannot save the cart. Keep this tab open until your order is complete.</p>}
  </section>;
}