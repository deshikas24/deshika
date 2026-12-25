import { Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { PackageOpen, RefreshCw } from 'lucide-react';
import { MAX_AUTO_RETRIES } from '@/lib/read-retry';
import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { Button } from './ui/button';
import { ProductCard } from './ProductCard';
import type { Product, Category } from '@/lib/catalog';

export function CategoryNav({ categories, current }: { categories: Category[]; current?: string }) {
  return <nav aria-label="Product categories" className="flex flex-wrap gap-2 border-b pb-4 text-xs sm:text-sm">
    <Link to="/shop" aria-current={!current ? 'page' : undefined} className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${!current ? 'bg-primary text-primary-foreground' : 'border bg-card text-foreground/80 hover:border-royal hover:text-royal'}`}>All products</Link>
    {categories.map(c => <Link key={c.id} to="/category/$slug" params={{ slug: c.slug }} aria-current={current === c.slug ? 'page' : undefined} className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${current === c.slug ? 'bg-primary text-primary-foreground' : 'border bg-card text-foreground/80 hover:border-royal hover:text-royal'}`}>{c.name}</Link>)}
  </nav>;
}
export function CatalogGrid({ products, categories }: { products: Product[]; categories: Category[] }) {
  if (!products.length) return <div className="py-20 text-center"><PackageOpen className="mx-auto size-10 text-muted-foreground" /><h2 className="mt-4 text-xl font-semibold">No products yet</h2><p className="mt-2 text-muted-foreground">New favorites are on their way.</p></div>;
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{products.map(p => <ProductCard key={p.id} product={p} category={categories.find(c => c.id === p.category_id)?.name} />)}</div>;
}
// Counts automatic retries for this page load, so a store that stays down ends on the button instead of looping.
let autoRetries = 0;
export function CatalogError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  const boundary = useQueryErrorResetBoundary();
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    if (autoRetries >= MAX_AUTO_RETRIES) return;
    autoRetries += 1;
    setRetrying(true);
    const timer = setTimeout(() => { boundary.reset(); void router.invalidate(); reset(); }, 400 * autoRetries);
    return () => clearTimeout(timer);
  }, [boundary, router, reset]);
  if (retrying) return <div role="status" className="mx-auto max-w-7xl px-4 py-20 text-center text-muted-foreground">Loading the collection…</div>;
  return <div role="alert" className="mx-auto max-w-7xl px-4 py-20 text-center"><h1 className="text-2xl font-bold">The collection couldn’t load</h1><p className="mt-3 text-muted-foreground">Please try again in a moment.</p><Button className="mt-6" onClick={() => { boundary.reset(); void router.invalidate(); reset(); }}><RefreshCw />Try again</Button></div>;
}
export function CatalogNotFound() {
  return <div className="px-4 py-20 text-center"><h1 className="text-2xl font-bold">This item isn’t available</h1><Button asChild className="mt-6"><Link to="/shop">Back to shop</Link></Button></div>;
}