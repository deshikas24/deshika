import { queryOptions } from '@tanstack/react-query';
import { getLandingPage, getLandingReviews, getProductReviews, getPublishedPages, getPage, getProductStats } from './catalog.functions';
import { READ_RETRY } from './read-retry';
import { readCatalog, readStorefront, readShipping, readTracking, readSeo, readPromo, readHomepage, readSupport } from './catalog-access';

export const catalogQuery = queryOptions({ queryKey: ['catalog'], queryFn: () => readCatalog(), staleTime: 60_000, ...READ_RETRY });
export const storefrontQuery = queryOptions({ queryKey: ['storefront-settings'], queryFn: () => readStorefront(), staleTime: 60_000, refetchOnMount: 'always' });
export const shippingQuery = queryOptions({ queryKey: ['shipping-settings'], queryFn: () => readShipping(), staleTime: 30_000 });
export const trackingQuery = queryOptions({ queryKey: ['tracking-settings'], queryFn: () => readTracking(), staleTime: 60_000 });
export const seoQuery = queryOptions({ queryKey: ['seo-settings'], queryFn: () => readSeo(), staleTime: 60_000 });
export const reviewsQuery = (productId: string) => queryOptions({ queryKey: ['reviews', productId], queryFn: () => getProductReviews({ data: { productId } }), staleTime: 60_000 });
export const landingReviewsQuery = (landingPageId: string) => queryOptions({ queryKey: ['landing-reviews', landingPageId], queryFn: () => getLandingReviews({ data: { landingPageId } }), staleTime: 60_000 });
export const pagesQuery = queryOptions({ queryKey: ['pages'], queryFn: () => getPublishedPages(), staleTime: 60_000 });
export const pageQuery = (slug: string) => queryOptions({ queryKey: ['pages', slug], queryFn: () => getPage({ data: { slug } }), staleTime: 60_000, ...READ_RETRY });

export const promoQuery = queryOptions({ queryKey: ['promo-settings'], queryFn: () => readPromo(), staleTime: 60_000 });
export const landingQuery = (slug: string) => queryOptions({ queryKey: ['landing', slug], queryFn: () => getLandingPage({ data: { slug } }), staleTime: 60_000, ...READ_RETRY });

export const homepageQuery = queryOptions({ queryKey: ['homepage-settings'], queryFn: () => readHomepage(), staleTime: 60_000 });
export const supportQuery = queryOptions({ queryKey: ['support-settings'], queryFn: () => readSupport(), staleTime: 60_000 });
export const productStatsQuery = queryOptions({ queryKey: ['product-stats'], queryFn: () => getProductStats(), staleTime: 5 * 60_000 });
