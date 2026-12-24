import { createFileRoute } from '@tanstack/react-router';
import { catalogHead } from '@/lib/catalog';
import { OPEN_COOKIE_SETTINGS } from '@/components/TrackingManager';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/privacy')({ staticData: { sitemap: true },
  head: () => catalogHead('/privacy', 'Privacy policy', 'How Comfort Z uses your data, cookies, and Meta, TikTok and Google measurement tools.'),
  component: PrivacyPage,
});

function PrivacyPage() {
  return <section className="mx-auto max-w-3xl space-y-5 px-4 py-12 text-sm leading-7">
    <h1 className="text-3xl font-bold text-brand-deep">Privacy policy</h1>
    <p>Comfort Z uses the details you give at checkout (name, phone, address) only to deliver your order.</p>
    <h2 className="text-lg font-bold">Measurement and advertising</h2>
    <p>We count visits to our shop without cookies (Lovable analytics). When you allow it, we also use Google Analytics and Google Tag Manager (Google), the Meta Pixel (Meta Platforms) and the TikTok Pixel (TikTok) to measure product views, items added to cart, checkouts started, order forms sent and completed orders (order ID, value, currency and products), and to measure and improve our ads. These services may set cookies and receive your browser details, IP address and ad-click identifiers.</p>
    <p>Our server can also send the same events directly to Meta (Conversions API) and TikTok (Events API), to recover events your browser may have missed. This happens only when you have allowed advertising, never after you refuse. If you clicked “Accept all”, the phone number on a completed order is sent in scrambled (SHA-256 hashed) form so the platform can match the order to its ad; we never send your name or address.</p>
    <p>Depending on our settings, every visitor, or visitors from the EU/EEA, UK, Switzerland and Canada, are asked first, and these tools stay off for them unless they agree. If your browser sends a Global Privacy Control signal, we treat it as a refusal. You can change or withdraw your choice at any time; a refusal applies immediately.</p>
    <Button variant="outline" onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))}>Cookie settings</Button>
    <p>Your choice, the time you made it and the version of this notice are stored in your browser.</p>
  </section>;
}
