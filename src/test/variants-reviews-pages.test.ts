import { describe, expect, it } from 'vitest';
import { addCartItem, readCart, updateCartQuantity } from '@/lib/checkout';
import { averageRating, totalStock, variantPrice } from '@/lib/catalog';
import { validateVariants } from '@/lib/product-admin';
import { validateReview } from '@/lib/reviews';
import { validatePage } from '@/lib/pages';

const p = '11111111-1111-4111-8111-111111111111';
const m = '22222222-2222-4222-8222-222222222222';
const l = '33333333-3333-4333-8333-333333333333';
describe('product options', () => {
  it('keeps different sizes of one product as separate cart lines', () => {
    const lines = addCartItem(addCartItem([], p, 5, m), p, 5, l);
    expect(lines).toHaveLength(2);
    expect(readCart(JSON.stringify(lines))).toHaveLength(2);
    expect(updateCartQuantity(lines, `${p}:${m}`, 3, 5).find(x => x.variantId === m)?.quantity).toBe(3);
  });
  it('uses the option price when set, otherwise the product price', () => {
    expect(variantPrice({ price: 1000 }, { price: 1200 })).toBe(1200);
    expect(variantPrice({ price: 1000 }, { price: null })).toBe(1000);
  });
  it('counts stock across options', () => {
    expect(totalStock({ id: p, stock: 0 }, [{ product_id: p, stock: 2 }, { product_id: p, stock: 3 }] as never)).toBe(5);
  });
  it('requires a size or colour and rejects duplicates', () => {
    expect(validateVariants([{ size: '', color: '', price: '', stock: '1' }]).ok).toBe(false);
    expect(validateVariants([{ size: 'M', color: '', price: '', stock: '1' }, { size: 'm', color: '', price: '', stock: '2' }]).ok).toBe(false);
    expect(validateVariants([{ size: 'M', color: 'Red', price: '', stock: '1.5' }]).ok).toBe(false);
  });
});
describe('reviews', () => {
  it('only accepts ratings from 1 to 5', () => {
    expect(validateReview({ authorName: 'Rina', rating: 0, comment: 'Nice' })).not.toBeNull();
    expect(validateReview({ authorName: 'Rina', rating: 6, comment: 'Nice' })).not.toBeNull();
    expect(validateReview({ authorName: 'Rina', rating: 5, comment: 'Nice' })).toBeNull();
  });
  it('averages ratings to one decimal', () => { expect(averageRating([5, 4, 4])).toBe(4.3); });
});
describe('pages', () => {
  it('builds the web address from the title when empty', () => {
    const r = validatePage({ title: 'Return Policy', slug: '', content: '' });
    expect(r.ok && r.slug).toBe('return-policy');
  });
});
