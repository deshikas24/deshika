import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Check, ShoppingBag, Star } from 'lucide-react';
import { catalogQuery, productStatsQuery } from '@/lib/catalog.queries';
import { formatBDT, totalStock, type Product } from '@/lib/catalog';
import { useCart } from '@/lib/cart';
import { track } from '@/lib/tracking';
import { ProductImage } from './ProductImage';
import { WishlistButton } from './WishlistButton';
import { FlashSaleCountdown } from './FlashSaleCountdown';

const cartBtn = 'mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal disabled:opacity-50';

export function ProductCard({ product, category }: { product: Product; category?: string | undefined }) {
  const variants = useQuery(catalogQuery).data?.variants ?? [];
  const rating = useQuery(productStatsQuery).data?.ratings[product.id];
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const hasOptions = variants.some(v => v.product_id === product.id);
  const stock = totalStock(product, variants);
  const inStock = stock > 0;
  const quantity = cart.items.find(l => l.productId === product.id && !l.variantId)?.quantity ?? 0;
  const discount = product.compare_at_price != null && product.compare_at_price > product.price ? Math.round((1 - product.price / product.compare_at_price) * 100) : 0;
  return <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card transition-all duration-200 hover:border-royal/50 hover:shadow-lift">
    <div className="relative aspect-[4/3] overflow-hidden bg-muted/60">
      <Link to="/product/$slug" params={{ slug: product.slug }} tabIndex={-1} aria-hidden="true"><ProductImage src={product.images[0]} alt="" className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]" /></Link>
      {!inStock
        ? <span className="absolute left-2 top-2 rounded-md bg-foreground/90 px-2 py-0.5 text-[10px] font-semibold text-background">Out of stock</span>
        : discount > 0 && <span className="absolute left-2 top-2 rounded-md bg-orange px-1.5 py-0.5 text-[10px] font-bold text-orange-foreground">-{discount}%</span>}
      <WishlistButton productId={product.id} className="absolute right-2 top-2" />
      <span className="absolute bottom-2 left-2"><FlashSaleCountdown end={product.flash_sale_end_time} /></span>
    </div>
    <div className="flex flex-1 flex-col p-3 sm:p-3.5">
      <Link to="/product/$slug" params={{ slug: product.slug }} className="flex flex-1 flex-col">
        <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-royal">{category ?? 'Comfort Z'}</p>
        <h3 className="mt-0.5 line-clamp-2 min-h-9 text-[13px] font-bold leading-[1.35] text-foreground transition-colors group-hover:text-royal sm:text-sm">{product.name}</h3>
        {rating && <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground" aria-label={`Rated ${rating.avg} out of 5 from ${rating.count} reviews`}><Star className="size-3 fill-orange text-orange" /><span className="font-semibold text-foreground">{rating.avg.toFixed(1)}</span>({rating.count})</p>}
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <span className="text-sm font-extrabold text-primary sm:text-base">{formatBDT(product.price)}</span>
          {discount > 0 && <del className="text-[11px] text-muted-foreground">{formatBDT(product.compare_at_price!)}</del>}
        </div>
      </Link>
      {hasOptions
        ? <Link to="/product/$slug" params={{ slug: product.slug }} className={cartBtn}><ShoppingBag className="size-3.5" />Select Options</Link>
        : <button type="button" className={cartBtn} disabled={!cart.ready || !inStock || quantity >= Math.min(stock, 999)} aria-label={`Add ${product.name} to cart`}
            onClick={() => { cart.add(product); track.addToCart({ id: product.id, name: product.name, price: product.price, quantity: 1 }); setAdded(true); setTimeout(() => setAdded(false), 1500); }}>
            {added ? <><Check className="size-3.5" />Added</> : <><ShoppingBag className="size-3.5" />{inStock ? 'Add to Cart' : 'Out of Stock'}</>}
          </button>}
    </div>
  </article>;
}
