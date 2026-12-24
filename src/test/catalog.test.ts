import { describe, it, expect } from 'vitest';
import { selectProducts, latestProducts, isInStock, formatBDT, type Product } from '@/lib/catalog';

const product = (overrides: Partial<Product> = {}): Product => ({ id: 'p1', name: 'Test product', slug: 'test', category_id: 'wear', description: null, price: 690, compare_at_price: null, stock: 1, images: [], is_active: true, is_featured: false, flash_sale_end_time: null, created_at: '2026-10-23T00:00:00Z', updated_at: '2026-10-23T00:00:00Z', seo_title: null, seo_description: null, video_url: null, features: [], faqs: [], ...overrides });
describe('catalog rules', () => {
  it('only includes active products', () => { expect(selectProducts([product(), product({ id: 'hidden', is_active: false })]).map(p => p.id)).toEqual(['p1']); });
  it('filters products by the selected category', () => { expect(selectProducts([product(), product({ id: 'home', category_id: 'home' })], 'home').map(p => p.id)).toEqual(['home']); });
  it('selects the latest eight active products for the homepage', () => {
    const rows = Array.from({ length: 10 }, (_, i) => product({ id: String(i), created_at: `2026-10-${String(i + 1).padStart(2, '0')}T00:00:00Z` }));
    expect(latestProducts([...rows, product({ id: 'hidden', is_active: false, created_at: '2026-12-01T00:00:00Z' })]).map(p => p.id)).toEqual(['9','8','7','6','5','4','3','2']);
  });
  it('uses BDT for product prices', () => { expect(formatBDT(690)).toContain('690'); expect(new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' }).resolvedOptions().currency).toBe('BDT'); expect(formatBDT(690)).toMatch(/BDT|৳/); });
  it('reports zero stock as out of stock', () => { expect(isInStock({ stock: 0 })).toBe(false); expect(isInStock({ stock: 1 })).toBe(true); });
});
import { featuredProducts as _featured } from '@/lib/catalog';
describe('featuredProducts', () => {
  it('shows only products marked featured when any are featured', () => {
    const base = { is_active: true, created_at: '2026-01-01', category_id: null } as never;
    const list = [
      { ...(base as object), id: '1', slug: 'a', is_featured: true },
      { ...(base as object), id: '2', slug: 'logo', is_featured: false, created_at: '2026-09-01' },
    ] as never[];
    expect(_featured(list).map((p: { slug: string }) => p.slug)).toEqual(['a']);
  });
});
