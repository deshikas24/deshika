import { describe, it, expect } from 'vitest';
import { searchProducts } from '@/lib/search';
const p = (o: any) => ({ id: o.name, is_active: true, description: null, category_id: null, ...o });
const products = [p({ name: 'Blue Shirt' }), p({ name: 'Mug', description: 'blue ceramic' }), p({ name: 'Blue Hidden', is_active: false }), p({ name: 'Pillow', category_id: 'c1' })] as any;
const cats = [{ id: 'c1', name: 'Bedding' }] as any;
describe('searchProducts', () => {
  it('ranks name matches above description matches', () => { expect(searchProducts(products, cats, 'blue').map(x => x.name)).toEqual(['Blue Shirt', 'Mug']); });
  it('matches category names', () => { expect(searchProducts(products, cats, 'bedd')[0]?.name).toBe('Pillow'); });
  it('ignores queries shorter than 2 letters', () => { expect(searchProducts(products, cats, 'b')).toEqual([]); });
});
