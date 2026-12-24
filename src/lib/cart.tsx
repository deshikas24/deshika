import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { addCartItem, updateCartQuantity, readCart, lineKey, CART_KEY, type CartLine } from './checkout';
import type { Product, Variant } from './catalog';

type CartState = { items: CartLine[]; ready: boolean; count: number; add: (p: Product, v?: Variant, quantity?: number) => void; remove: (key: string) => void; update: (key: string, quantity: number, stock: number) => void; clear: () => void; storageError: boolean };
const CartContext = createContext<CartState | null>(null);
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try { setItems(readCart(localStorage.getItem(CART_KEY))); } catch { setStorageError(true); }
    setReady(true);
    const sync = (event: StorageEvent) => { if (event.key === CART_KEY) setItems(readCart(event.newValue)); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch { setStorageError(true); }
  }, [items, ready]);
  return <CartContext.Provider value={{ items, ready, storageError, count: items.reduce((n, l) => n + l.quantity, 0),
    add: (p, v, qty = 1) => { if (ready && p.is_active) setItems(lines => addCartItem(lines, p.id, v ? v.stock : p.stock, v?.id, qty)); },
    remove: key => setItems(lines => lines.filter(l => lineKey(l) !== key)),
    update: (id, quantity, stock) => setItems(lines => updateCartQuantity(lines, id, quantity, stock)),
    clear: () => { setItems([]); try { localStorage.removeItem(CART_KEY); } catch { setStorageError(true); } },
  }}>{children}</CartContext.Provider>;
}
export function useCart() { const cart = useContext(CartContext); if (!cart) throw new Error('CartProvider is required'); return cart; }