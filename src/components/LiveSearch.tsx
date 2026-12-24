import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { catalogQuery } from '@/lib/catalog.queries';
import { formatBDT, totalStock } from '@/lib/catalog';
import { searchProducts } from '@/lib/search';
import { ProductImage } from './ProductImage';

export function LiveSearch({ className = '', onDone }: { className?: string; onDone?: () => void }) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { data } = useQuery({ ...catalogQuery, enabled: open || text.length > 0 });

  useEffect(() => { const t = setTimeout(() => setQ(text), 300); return () => clearTimeout(t); }, [text]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const all = data ? searchProducts(data.products, data.categories, q) : [];
  const results = all.slice(0, 6);
  const done = () => { setOpen(false); setText(''); onDone?.(); };
  const viewAll = () => { if (text.trim().length < 2) return; navigate({ to: '/shop', search: { q: text.trim() } }); done(); };

  return <div ref={box} className={`relative ${className}`}>
    <div className="flex items-center gap-2 rounded-full border border-border bg-muted pl-3.5 pr-1.5 text-foreground shadow-sm transition-[border-color,box-shadow] focus-within:border-primary focus-within:shadow-[0_0_0_3px_var(--primary-soft)]">
      <Search className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={2} />
      <input type="search" value={text} onChange={e => { setText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onKeyDown={e => { if (e.key === 'Enter') viewAll(); if (e.key === 'Escape') setOpen(false); }}
        placeholder="Search products…" aria-label="Search products" className="h-9 w-full min-w-0 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground sm:h-10 sm:text-sm [&::-webkit-search-cancel-button]:hidden" />
      {text && <button type="button" aria-label="Clear search" onClick={() => { setText(''); setQ(''); }} className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"><X className="size-3.5" /></button>}
    </div>
    {open && q.trim().length >= 2 && <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-xl">
      {!data ? <p className="p-4 text-sm text-muted-foreground">Searching…</p>
        : !results.length ? <p className="p-4 text-sm text-muted-foreground">No products match “{q.trim()}”.</p>
        : <ul className="max-h-[60vh] divide-y overflow-y-auto">{results.map(p => {
            const stock = totalStock(p, data.variants);
            return <li key={p.id}><Link to="/product/$slug" params={{ slug: p.slug }} onClick={done} className="flex items-center gap-3 p-3 hover:bg-muted">
              <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-muted"><ProductImage src={p.images[0]} alt={p.name} className="size-full object-cover" /></div>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-sm font-bold text-brand-deep">{formatBDT(p.price)}</p></div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${stock > 0 ? 'bg-success/15 text-success' : 'bg-destructive/10 text-destructive'}`}>{stock > 0 ? (stock <= 5 ? `Only ${stock} left` : 'In stock') : 'Out of stock'}</span>
            </Link></li>;
          })}</ul>}
      {data && all.length > 0 && <button type="button" onClick={viewAll} className="block w-full border-t p-3 text-center text-sm font-semibold text-primary hover:bg-tint">View all {all.length} results</button>}
    </div>}
  </div>;
}
