import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Headphones, Phone, X } from 'lucide-react';
import { supportQuery } from '@/lib/catalog.queries';
import { whatsappLink } from '@/lib/support';
import { Button } from './ui/button';

export function WhatsAppIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.93.95-3.48-.22-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.98 6.67 2.77a9.37 9.37 0 0 1 2.76 6.68c0 5.2-4.24 9.44-9.44 9.44zm8.04-17.48A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.7l6.1-1.6a11.33 11.33 0 0 0 5.37 1.37h.01c6.26 0 11.36-5.1 11.37-11.36 0-3.04-1.18-5.89-3.33-8.04z"/></svg>;
}

function FacebookIcon({ className }: { className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor"><path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07"/></svg>;
}

type Action = { key: string; label: string; href: string; external: boolean; className: string; icon: ReactNode };

/** Floating Help Center: a support button that expands upward into Call, WhatsApp and Facebook. */
export function SupportLauncher() {
  const { data } = useQuery(supportQuery);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: PointerEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  const actions: Action[] = [
    ...(data?.phone ? [{ key: 'call', label: 'Call us', href: `tel:${data.phone}`, external: false, className: 'bg-call text-call-foreground', icon: <Phone className="size-5" fill="currentColor" strokeWidth={0} /> }] : []),
    ...(data?.whatsapp ? [{ key: 'wa', label: 'WhatsApp', href: whatsappLink(data.whatsapp), external: true, className: 'bg-whatsapp text-whatsapp-foreground', icon: <WhatsAppIcon className="size-6" /> }] : []),
    ...(data?.facebookUrl ? [{ key: 'fb', label: 'Facebook', href: data.facebookUrl, external: true, className: 'bg-facebook text-facebook-foreground', icon: <FacebookIcon className="size-6" /> }] : []),
  ];

  return <div ref={root} className="fixed right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex flex-col items-end gap-3 md:right-5 md:bottom-5">
    <ul id="help-center-actions" aria-label="Help Center" className="flex flex-col items-end gap-3">
      {actions.map((a, i) => (
        <li key={a.key} style={{ transitionDelay: open ? `${(actions.length - 1 - i) * 50}ms` : '0ms' }}
          className={`transition-all duration-200 ease-out motion-reduce:transition-none ${open ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-4 scale-75 opacity-0'}`}>
          <a href={a.href} tabIndex={open ? 0 : -1} aria-hidden={!open} onClick={() => setOpen(false)}
            {...(a.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="group flex items-center gap-2 rounded-full outline-none">
            <span className="rounded-full bg-card px-3 py-1.5 text-xs font-bold text-foreground shadow-card">{a.label}</span>
            <span className={`flex size-12 items-center justify-center rounded-full shadow-lift ring-4 ring-card transition-transform group-hover:scale-110 group-focus-visible:scale-110 ${a.className}`}>{a.icon}</span>
          </a>
        </li>
      ))}
    </ul>
    <Button size="icon" type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="help-center-actions"
      aria-label={open ? 'Close Help Center' : 'Open Help Center'} title="Help Center"
      className={`relative size-14 rounded-full border-2 border-card bg-royal text-royal-foreground shadow-lift ring-4 ring-royal/25 transition-transform hover:scale-105 hover:bg-primary-hover/90 ${open ? '' : 'animate-float motion-reduce:animate-none'}`}>
      <Headphones className={`absolute size-6 transition-all duration-200 ${open ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'}`} />
      <X className={`absolute size-6 transition-all duration-200 ${open ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-0 opacity-0'}`} />
    </Button>
  </div>;
}

export function ProductContactActions({ name }: { name: string }) {
  const { data } = useQuery(supportQuery);
  return <div className="mt-3 grid grid-cols-2 gap-3">
    {data?.phone && <Button variant="outline" asChild><a href={`tel:${data.phone}`}><Phone />Call</a></Button>}
    {data?.whatsapp && <Button variant="outline" asChild><a href={`${whatsappLink(data.whatsapp)}?text=${encodeURIComponent(`I'd like to know more about ${name}.`)}`} target="_blank" rel="noopener noreferrer"><WhatsAppIcon className="size-4 text-whatsapp" />WhatsApp</a></Button>}
  </div>;
}