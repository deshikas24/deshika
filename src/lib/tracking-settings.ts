// Public tracking settings (site_settings 'tracking'). Tokens never live here — see tracking_secrets.
export type ConsentMode = 'everyone' | 'required' | 'off';
export type TrackingSettings = {
  metaPixelId: string; metaEnabled: boolean; metaServerEnabled: boolean;
  ga4Id: string; ga4Enabled: boolean;
  gtmId: string; gtmEnabled: boolean;
  tiktokPixelId: string; tiktokEnabled: boolean; tiktokServerEnabled: boolean;
  headScript: string; bodyScript: string; customEnabled: boolean;
  consentMode: ConsentMode;
};
export const TRACKING_KEY = 'tracking';
export const SCRIPT_MAX = 20_000;
export const DEFAULT_TRACKING: TrackingSettings = {
  metaPixelId: '', metaEnabled: true, metaServerEnabled: false,
  ga4Id: '', ga4Enabled: true,
  gtmId: '', gtmEnabled: true,
  tiktokPixelId: '', tiktokEnabled: true, tiktokServerEnabled: false,
  headScript: '', bodyScript: '', customEnabled: false,
  consentMode: 'required',
};

export const isPixelId = (v: string) => /^\d{5,20}$/.test(v);
export const isGa4Id = (v: string) => /^G-[A-Z0-9]{4,15}$/.test(v);
export const isGtmId = (v: string) => /^GTM-[A-Z0-9]{4,12}$/.test(v);
export const isTiktokPixelId = (v: string) => /^[A-Z0-9]{10,30}$/.test(v);

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

/** Only well-formed IDs survive, so nothing odd can reach a script URL. */
export function normalizeTracking(raw: unknown): TrackingSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pixel = str(r['metaPixelId']);
  const ga = str(r['ga4Id']).toUpperCase();
  const gtm = str(r['gtmId']).toUpperCase();
  const tt = str(r['tiktokPixelId']).toUpperCase();
  const mode = r['consentMode'];
  const d = DEFAULT_TRACKING;
  return {
    metaPixelId: isPixelId(pixel) ? pixel : '', metaEnabled: bool(r['metaEnabled'], d.metaEnabled), metaServerEnabled: bool(r['metaServerEnabled'], d.metaServerEnabled),
    ga4Id: isGa4Id(ga) ? ga : '', ga4Enabled: bool(r['ga4Enabled'], d.ga4Enabled),
    gtmId: isGtmId(gtm) ? gtm : '', gtmEnabled: bool(r['gtmEnabled'], d.gtmEnabled),
    tiktokPixelId: isTiktokPixelId(tt) ? tt : '', tiktokEnabled: bool(r['tiktokEnabled'], d.tiktokEnabled), tiktokServerEnabled: bool(r['tiktokServerEnabled'], d.tiktokServerEnabled),
    headScript: typeof r['headScript'] === 'string' ? r['headScript'].slice(0, SCRIPT_MAX) : '',
    bodyScript: typeof r['bodyScript'] === 'string' ? r['bodyScript'].slice(0, SCRIPT_MAX) : '',
    customEnabled: bool(r['customEnabled'], d.customEnabled),
    consentMode: mode === 'everyone' || mode === 'off' ? mode : 'required',
  };
}

/** What actually runs in the browser: an integration needs both an ID and its switch on. */
export function activeTags(s: TrackingSettings) {
  return {
    meta: s.metaEnabled && !!s.metaPixelId,
    ga4: s.ga4Enabled && !!s.ga4Id,
    gtm: s.gtmEnabled && !!s.gtmId,
    tiktok: s.tiktokEnabled && !!s.tiktokPixelId,
    custom: s.customEnabled && !!(s.headScript.trim() || s.bodyScript.trim()),
  };
}
