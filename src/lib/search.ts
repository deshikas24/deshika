import type { Product, Category } from './catalog';

/** Ranks active products by query match: name first, then category, then description. */
export function searchProducts(products: Product[], categories: Category[], query: string, limit = Infinity): Product[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const terms = q.split(/\s+/);
  const catName = new Map(categories.map(c => [c.id, c.name.toLowerCase()]));
  const scored: { p: Product; s: number }[] = [];
  for (const p of products) {
    if (!p.is_active) continue;
    const name = p.name.toLowerCase();
    const cat = (p.category_id && catName.get(p.category_id)) || '';
    const desc = (p.description ?? '').toLowerCase();
    let s = 0;
    let all = true;
    for (const t of terms) {
      if (name.includes(t)) s += name.startsWith(t) ? 4 : 3;
      else if (cat.includes(t)) s += 2;
      else if (desc.includes(t)) s += 1;
      else { all = false; break; }
    }
    if (all) scored.push({ p, s });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, limit).map(x => x.p);
}
