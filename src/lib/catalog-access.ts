import { createIsomorphicFn } from '@tanstack/react-start';
import { getCatalog, getStorefrontSettings, getShippingSettings, getTrackingSettings, getSeoSettings, getPromoSettings, getHomepageSettings, getSupportSettings } from './catalog.functions';

// Server rendering retains the safe public server functions. Browser navigation
// and refetches use the public Supabase client, with no same-origin RPC for these reads.
export const readCatalog = createIsomorphicFn()
  .server(() => getCatalog())
  .client(async () => (await import('./catalog-browser')).readBrowserCatalog());
export const readStorefront = createIsomorphicFn()
  .server(() => getStorefrontSettings())
  .client(async () => (await import('./catalog-browser')).readBrowserSetting('storefront'));
export const readShipping = createIsomorphicFn()
  .server(() => getShippingSettings())
  .client(async () => (await import('./catalog-browser')).readBrowserSetting('shipping'));
export const readTracking = createIsomorphicFn()
  .server(() => getTrackingSettings())
  .client(async () => (await import('./catalog-browser')).readBrowserSetting('tracking'));
export const readSeo = createIsomorphicFn()
  .server(() => getSeoSettings())
  .client(async () => (await import('./catalog-browser')).readBrowserSetting('seo'));
export const readPromo = createIsomorphicFn()
  .server(() => getPromoSettings())
  .client(async () => (await import('./catalog-browser')).readBrowserSetting('promo'));
export const readHomepage = createIsomorphicFn()
  .server(() => getHomepageSettings())
  .client(async () => (await import('./catalog-browser')).readBrowserSetting('homepage'));
export const readSupport = createIsomorphicFn()
  .server(() => getSupportSettings())
  .client(async () => (await import('./catalog-browser')).readBrowserSetting('support'));