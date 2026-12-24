import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Download, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { storefrontQuery } from "@/lib/catalog.queries";
import { INSTALL_DISMISS_KEY, isIosSafari, shouldShowInstallBanner, type InstallPlatform } from "@/lib/install-prompt";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** Top banner inviting shoppers to install the Comfort Z App (Chrome/Android prompt, iPhone instructions). */
export function InstallAppBanner({ initialIcon }: { initialIcon?: string | null | undefined }) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const { data: storefront } = useQuery(storefrontQuery);
  const iconSrc = storefront?.faviconUrl ?? initialIcon ?? "/icons/icon-192.png";
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [platform, setPlatform] = useState<InstallPlatform>("none");
  const [standalone, setStandalone] = useState(true);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);

  useEffect(() => {
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    const saved = Number(localStorage.getItem(INSTALL_DISMISS_KEY));
    setDismissedAt(Number.isFinite(saved) && saved > 0 ? saved : null);
    if (isIosSafari(navigator.userAgent)) setPlatform("ios");
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as InstallEvent); setPlatform("prompt"); };
    const onInstalled = () => { setDeferred(null); setStandalone(true); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  const visible = shouldShowInstallBanner({ standalone, platform, dismissedAt, now: Date.now(), path });

  const dismiss = () => { const now = Date.now(); localStorage.setItem(INSTALL_DISMISS_KEY, String(now)); setDismissedAt(now); };
  const install = async () => {
    if (platform === "ios" || !deferred) {
      toast("Install Comfort Z", { description: "Tap the Share button, then “Add to Home Screen”.", duration: 8000 });
      return;
    }
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") setStandalone(true); else dismiss();
  };

  return (
    <div aria-hidden={!visible} className={`grid overflow-hidden bg-card transition-[grid-template-rows,opacity] duration-300 ease-out ${visible ? "grid-rows-[1fr] border-b border-border opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
      <div className="min-h-0">
        <div role="region" aria-label="Install the Comfort Z App" className="container mx-auto flex items-center gap-3 px-4 py-2.5">
          <img src={iconSrc} alt="" width={40} height={40} className="size-10 shrink-0 rounded-xl border border-border bg-card object-contain p-0.5 shadow-card" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-foreground">Comfort Z App</p>
            <p className="truncate text-xs text-muted-foreground">দ্রুত অর্ডার করুন — এক ট্যাপে খুলুন</p>
          </div>
          <Button size="sm" className="shrink-0 rounded-full px-4" onClick={install} tabIndex={visible ? 0 : -1}><Download />Install</Button>
          <Button size="icon" variant="ghost" className="size-8 shrink-0 rounded-full" aria-label="Dismiss install banner" onClick={dismiss} tabIndex={visible ? 0 : -1}><X className="size-4" /></Button>
        </div>
      </div>
    </div>
  );
}
