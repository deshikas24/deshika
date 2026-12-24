import { useState } from 'react';
import { Check, ShoppingBag, Zap } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { Button } from './ui/button';
import { useCart } from '@/lib/cart';
import { lineKey } from '@/lib/checkout';
import { variantLabel, variantPrice, type Product, type Variant } from '@/lib/catalog';
import { track } from '@/lib/tracking';

/** When the product has options, `needsVariant` is true and the button stays off until one is picked. */
export function AddToCartButton({ product, variant, needsVariant = false, quantity: addQty = 1, className, buyNow = false, addLabel, buyLabel }: { product: Product; variant?: Variant | undefined; needsVariant?: boolean; quantity?: number; className?: string; buyNow?: boolean; addLabel?: string; buyLabel?: string }) {
  const cart = useCart();
  const navigate = useNavigate();
  const [added, setAdded] = useState<string | null>(null);
  const key = lineKey({ productId: product.id, variantId: variant?.id });
  const stock = variant ? variant.stock : product.stock;
  const quantity = cart.items.find(l => lineKey(l) === key)?.quantity ?? 0;
  const limit = quantity >= Math.min(stock, 999);
  const missing = needsVariant && !variant;
  const qtyToAdd = Math.max(1, Math.min(stock, Math.floor(addQty)));
  const label = missing ? 'Select an option' : stock < 1 ? 'Out of stock' : limit ? 'Stock limit reached' : added === key ? 'Added · Add another' : (addLabel || 'Add to Cart');
  if (buyNow) return <Button variant="buy" className={className} disabled={!cart.ready || !product.is_active || missing || stock < 1} onClick={() => {
    if (quantity === 0) { cart.add(product, variant, qtyToAdd); track.addToCart({ id: product.id, name: variant ? `${product.name} (${variantLabel(variant)})` : product.name, price: variantPrice(product, variant), quantity: qtyToAdd, variantId: variant?.id }); }
    void navigate({ to: '/checkout' });
  }}><Zap />{missing ? 'Select an option' : stock < 1 ? 'Out of stock' : (buyLabel || 'Buy Now')}</Button>;
  return <Button variant="soft" className={className} disabled={!cart.ready || !product.is_active || missing || stock < 1 || limit} onClick={() => {
    cart.add(product, variant, qtyToAdd);
    track.addToCart({ id: product.id, name: variant ? `${product.name} (${variantLabel(variant)})` : product.name, price: variantPrice(product, variant), quantity: qtyToAdd, variantId: variant?.id });
    setAdded(key);
  }}>
    {added === key && !missing ? <Check /> : <ShoppingBag />}{label}
  </Button>;
}
