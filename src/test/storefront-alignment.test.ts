import { describe, expect, it } from 'vitest';
import { buildWebManifest, faviconProblem } from '@/lib/favicon';
import { normalizeStorefront } from '@/lib/site-settings';
import { CAMPAIGN_TEMPLATE, normalizeProblemSolution, normalizeProductShowcase, normalizeVideoShowcase, youtubeEmbedUrl } from '@/lib/landing';

describe('favicon uploads', () => {
  it('accepts the requested 32 × 32 PNG size', () => {
    expect(faviconProblem({ type: 'image/png', size: 1000 }, 32, 32)).toBeNull();
    expect(faviconProblem({ type: 'image/png', size: 1000 }, 32, 64)).not.toBeNull();
  });
  it('accepts the requested 512 × 512 PNG size', () => {
    expect(faviconProblem({ type: 'image/png', size: 1000 }, 512, 512)).toBeNull();
    expect(faviconProblem({ type: 'image/png', size: 1000 }, 512, 256)).not.toBeNull();
  });
  it('rejects non-PNG files and over-size uploads', () => {
    expect(faviconProblem({ type: 'image/svg+xml', size: 1000 }, 32, 32)).not.toBeNull();
    expect(faviconProblem({ type: 'image/png', size: 5 * 1024 * 1024 + 1 }, 32, 32)).not.toBeNull();
  });
});

describe('optional storefront fields', () => {
  it('does not supply unwanted default footer copy', () => {
    expect(normalizeStorefront({}).footerDescription).toBe('');
    expect(normalizeStorefront({ footerDescription: ' ' }).footerDescription).toBe('');
    expect(normalizeStorefront({ footerDescription: 'Shop Comfort Z' }).footerDescription).toBe('Shop Comfort Z');
  });
  it('only allows HTTPS favicon locations', () => {
    expect(normalizeStorefront({ faviconUrl: 'https://shop.example/favicon.png' }).faviconUrl).toBe('https://shop.example/favicon.png');
    expect(normalizeStorefront({ faviconUrl: 'javascript:alert(1)' }).faviconUrl).toBeNull();
  });
});

describe('PWA manifest icons', () => {
  it('includes the uploaded HTTPS favicon alongside 192 and 512 app icons', () => {
    const manifest = buildWebManifest('https://cdn.example/favicon.png');
    expect(manifest.icons[0]?.src).toBe('https://cdn.example/favicon.png');
    expect(manifest.icons.some((i) => i.sizes === '192x192')).toBe(true);
    expect(manifest.icons.some((i) => i.sizes === '512x512')).toBe(true);
  });
  it('ignores non-HTTPS favicon URLs in the manifest', () => {
    const manifest = buildWebManifest('javascript:alert(1)');
    expect(manifest.icons.every((i) => i.src.startsWith('/icons/'))).toBe(true);
  });
});

describe('modular landing page sections', () => {
  it('follows the sequential product -> problem/solution -> video -> benefits -> reviews -> cta flow', () => {
    expect(CAMPAIGN_TEMPLATE).toEqual(['product_showcase', 'problem_solution', 'video_showcase', 'benefits', 'reviews', 'cta']);
  });
  it('parses standard, short and shorts YouTube URLs into safe nocookie embeds', () => {
    expect(youtubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
    expect(youtubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
    expect(youtubeEmbedUrl('https://youtube.com/shorts/dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0');
    expect(youtubeEmbedUrl('https://evil.example/watch?v=dQw4w9WgXcQ')).toBe('');
  });
  it('normalizes product showcase, problem-solution and video content safely', () => {
    const ps = normalizeProductShowcase({ image: 'javascript:alert(1)', title: 'Chopper' });
    expect(ps.image).toBe('');
    expect(ps.addToCartLabel).toBe('Add to Cart');
    expect(ps.buyNowLabel).toBe('Buy Now');
    const prob = normalizeProblemSolution({ problemImage: 'https://cdn.example/p.jpg', solutionImage: 'http://bad/s.jpg' });
    expect(prob.problemImage).toBe('https://cdn.example/p.jpg');
    expect(prob.solutionImage).toBe('');
    const vid = normalizeVideoShowcase({ youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ' });
    expect(vid.addToCartLabel).toBe('Add to Cart');
  });
});