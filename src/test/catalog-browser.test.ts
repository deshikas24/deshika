import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: mocks }));
import { readBrowserCatalog, readBrowserSetting, PUBLIC_SETTINGS_NORMALIZERS } from '@/lib/catalog-browser';

function query(data: unknown[], error: unknown = null) {
  const chain = {
    select: vi.fn(() => chain), eq: vi.fn(() => chain), order: vi.fn(() => chain),
    range: vi.fn().mockResolvedValue({ data, error }),
    maybeSingle: vi.fn().mockResolvedValue({ data: data[0] ?? null, error }),
  };
  return chain;
}

beforeEach(() => vi.clearAllMocks());
describe('direct browser Supabase reads', () => {
  it('fetches active products and keeps only their variants even for an admin session', async () => {
    const products = query([{ id: 'active' }]);
    const categories = query([{ id: 'category' }]);
    const variants = query([{ id: 'visible', product_id: 'active' }, { id: 'hidden', product_id: 'inactive' }]);
    mocks.from.mockImplementation((table: string) => ({ products, categories, product_variants: variants })[table as 'products' | 'categories' | 'product_variants']);
    const result = await readBrowserCatalog();
    expect(products.eq).toHaveBeenCalledWith('is_active', true);
    expect(categories.eq).toHaveBeenCalledWith('is_active', true);
    expect(result.variants.map(v => v.id)).toEqual(['visible']);
    expect(result.categories.map(c => c.id)).toEqual(['category']);
  });
  it('continues fetching beyond the 1000-row Supabase default', async () => {
    const products = query([{ id: 'last' }]);
    products.range.mockResolvedValueOnce({ data: Array.from({ length: 1000 }, (_, n) => ({ id: String(n) })), error: null });
    const empty = query([]);
    mocks.from.mockImplementation((table: string) => table === 'products' ? products : empty);
    const result = await readBrowserCatalog();
    expect(result.products).toHaveLength(1001);
    expect(products.range).toHaveBeenNthCalledWith(2, 1000, 1999);
  });
  it('reads updated header and footer logos from the storefront row', async () => {
    const settings = query([{ value: { logoUrl: 'https://example.com/header.png', footerLogoUrl: 'https://example.com/footer.png' } }]);
    mocks.from.mockReturnValue(settings);
    const result = await readBrowserSetting('storefront');
    expect(mocks.from).toHaveBeenCalledWith('site_settings');
    expect(settings.eq).toHaveBeenCalledWith('key', 'storefront');
    expect(result.logoUrl).toBe('https://example.com/header.png');
    expect(result.footerLogoUrl).toBe('https://example.com/footer.png');
  });
  it('allows only the seven existing public settings keys', () => {
    expect(Object.keys(PUBLIC_SETTINGS_NORMALIZERS).sort()).toEqual(['homepage', 'promo', 'seo', 'shipping', 'storefront', 'support', 'tracking']);
  });
  it('does not silently replace logo settings with defaults on a permission error', async () => {
    mocks.from.mockReturnValue(query([], { code: '42501' }));
    await expect(readBrowserSetting('storefront')).rejects.toThrow('Store settings could not be loaded');
  });
});