import { Link } from '@tanstack/react-router';
import { ShoppingBag } from 'lucide-react';
import { Button } from './ui/button';
import { useCart } from '@/lib/cart';
import { variantLabel, variantsFor, type Product, type Variant } from '@/lib/catalog';
import { lineKey } from '@/lib/checkout';

export function useCartProducts({ products, variants }: { products: Product[]; variants: Variant[] }) {
  const cart = useCart();
  const lines = cart.items.map(item => {
    const found = products.find(p => p.id === item.productId);
    const options = found ? variantsFor(variants, found.id) : [];
    const variant = item.variantId ? options.find(v => v.id === item.variantId) : undefined;
    // A line is unusable if its option was removed, or the product gained options after it was added.
    const product = found && (item.variantId ? variant : options.length === 0) ? found : undefined;
    const stock = variant ? variant.stock : product?.stock ?? 0;
    const price = variant?.price ?? product?.price ?? 0;
    return { ...item, key: lineKey(item), product, variant, stock, price, label: variant ? variantLabel(variant) : '' };
  });
  const invalid = lines.some(l => !l.product || !l.product.is_active || l.quantity > l.stock);
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  return { ...cart, lines, invalid, subtotal };
}
export function EmptyCart() {
  return <div className="py-16 text-center"><ShoppingBag className="mx-auto size-12 text-muted-foreground" /><h2 className="mt-6 text-xl font-semibold">Your cart is empty</h2><Button asChild className="mt-6"><Link to="/shop">Browse products</Link></Button></div>;
}