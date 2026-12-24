import { useEffect, useRef, useState } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { trackingQuery } from '@/lib/catalog.queries';
import { readChoice } from '@/lib/consent';
import { initTracking, saveConsent, shouldShowBanner, track } from '@/lib/tracking';
import { activeTags } from '@/lib/tracking-settings';
import { Button } from './ui/button';
import { Switch } from './ui/switch';

export const OPEN_COOKIE_SETTINGS = 'comfort-z-open-cookie-settings';

export function TrackingManager() {
  const { data } = useQuery(trackingQuery);
  const path = useRouterState({ select: (r) => r.location.pathname });
  const [ready, setReady] = useState(false);
  const [show, setShow] = useState(false);
  const [details, setDetails] = useState(false);
  const [ads, setAds] = useState(false);
  const [ana, setAna] = useState(false);
  const [gpc, setGpc] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!data) return;
    let live = true;
    void initTracking(data).then(async () => { if (!live) return; setReady(true); if (await shouldShowBanner()) setShow(true); });
    return () => { live = false; };
  }, [data]);

  useEffect(() => { if (ready) track.pageView(path); }, [ready, path]);

  useEffect(() => {
    const open = () => {
      setGpc((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true);
      setAds(readChoice('advertising') === 'granted'); setAna(readChoice('analytics') === 'granted');
      setDetails(true); setShow(true);
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS, open);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS, open);
  }, []);

  useEffect(() => { if (show) panel.current?.focus(); }, [show, details]);

  if (!show) return null;
  const tags = data ? activeTags(data) : null;
  const usesCookies = !!tags && (tags.meta || tags.ga4 || tags.gtm || tags.tiktok || tags.custom);
  const decide = (choices: { analytics: boolean; advertising: boolean }) => { saveConsent(choices); setShow(false); setDetails(false); };
  return <div ref={panel} tabIndex={-1} role="region" aria-label="Cookie settings" className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-xl rounded-xl border bg-card p-5 text-sm shadow-lg outline-none md:bottom-3">
    <p className="font-bold text-brand-deep">Your privacy on Comfort Z</p>
    <p className="mt-2 text-muted-foreground">We count visits without cookies.{usesCookies && ' If you accept, we also use cookies to measure how the shop is used and to measure and improve our ads.'} <Link to="/privacy" className="underline">Privacy policy</Link></p>
    {details && <div className="mt-4 space-y-3 rounded-lg border bg-background p-3">
      {gpc && <p className="text-xs font-medium text-brand-deep">Your browser's privacy signal (Global Privacy Control) is on, so these stay off.</p>}
      <div className="flex items-center justify-between gap-3"><span><b className="block">Necessary</b><span className="text-xs text-muted-foreground">Cart, sign-in and checkout. Always on.</span></span><span className="text-xs font-semibold text-muted-foreground">Always on</span></div>
      <label className="flex items-center justify-between gap-3"><span><b className="block">Analytics</b><span className="text-xs text-muted-foreground">Measuring visits and how the shop is used. Provided by Lovable{tags?.ga4 ? ' and Google Analytics' : ''}.</span></span><Switch checked={ana && !gpc} disabled={gpc} onCheckedChange={setAna} aria-label="Analytics" /></label>
      <label className="flex items-center justify-between gap-3"><span><b className="block">Advertising</b><span className="text-xs text-muted-foreground">Measuring and improving our ads. Provided by {[tags?.meta && 'Meta', tags?.tiktok && 'TikTok', (tags?.gtm || tags?.custom) && 'Google and partners'].filter(Boolean).join(', ') || 'our ad partners'}.</span></span><Switch checked={ads && !gpc} disabled={gpc} onCheckedChange={setAds} aria-label="Advertising" /></label>
      <Button size="sm" variant="secondary" className="w-full" onClick={() => decide({ analytics: ana, advertising: ads })}>Save my choices</Button>
    </div>}
    <div className="mt-4 grid grid-cols-2 gap-2">
      <Button size="sm" onClick={() => decide({ analytics: true, advertising: true })}>Accept all</Button>
      <Button size="sm" onClick={() => decide({ analytics: false, advertising: false })}>Reject all</Button>
    </div>
    {!details && <Button size="sm" variant="ghost" className="mt-2 w-full" onClick={() => { setAds(readChoice('advertising') === 'granted'); setAna(readChoice('analytics') === 'granted'); setDetails(true); }}>Cookie settings</Button>}
  </div>;
}
