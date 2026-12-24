import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { promoQuery } from "@/lib/catalog.queries";
import { PROMO_DELAY_MS, PROMO_SEEN_KEY, shouldShowPromo } from "@/lib/promo";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";

export function PromoPopup() {
  const promo = useQuery(promoQuery).data;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!promo) return;
    let seen = false;
    try { seen = sessionStorage.getItem(PROMO_SEEN_KEY) === "1"; } catch { /* ignore */ }
    if (!shouldShowPromo(promo, seen)) return;
    const t = window.setTimeout(() => {
      setOpen(true);
      try { sessionStorage.setItem(PROMO_SEEN_KEY, "1"); } catch { /* ignore */ }
    }, PROMO_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [promo]);
  if (!promo) return null;
  const external = promo.buttonLink.startsWith("https://");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-2rem)] max-w-md gap-0 overflow-y-auto rounded-xl p-0 [&>button]:hidden">
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute right-3 top-3 z-10 flex size-10 items-center justify-center rounded-full bg-background/90 shadow"><X className="size-5" /></button>
        {promo.imageUrl && <img src={promo.imageUrl} alt="" className="aspect-[4/3] w-full object-cover sm:rounded-t-xl" />}
        <div className="space-y-3 p-6 text-center">
          <DialogTitle className="text-2xl font-bold text-brand-deep">{promo.title || "Special offer"}</DialogTitle>
          {promo.text ? <DialogDescription className="whitespace-pre-line text-sm leading-6">{promo.text}</DialogDescription> : <DialogDescription className="sr-only">Promotion</DialogDescription>}
          {promo.buttonLabel && promo.buttonLink && (
            <Button asChild className="mt-2 h-12 w-full text-base" onClick={() => setOpen(false)}>
              <a href={promo.buttonLink} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{promo.buttonLabel}</a>
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
