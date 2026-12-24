import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { channelOn, newOrdersSince, orderAlertText, type AlertOrder } from "@/lib/order-alerts";

const DEVICE_KEY = "dk-admin-order-alerts";
const SW_URL = "/admin-alerts-sw.js";
const POLL_MS = 10_000;

let audio: AudioContext | null = null;
/** Browsers only allow sound after a tap, so this is called from the bell button too. */
function unlockSound() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === "suspended") void audio.resume();
  } catch { /* no sound on this device */ }
}

/** Short two-note chime made in the browser, so no sound file is needed. */
function playChime() {
  if (!audio || audio.state !== "running") return;
  const now = audio.currentTime;
  [880, 1320].forEach((freq, i) => {
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = now + i * 0.18;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    osc.connect(gain).connect(audio!.destination);
    osc.start(start);
    osc.stop(start + 0.4);
  });
}

export const notificationSettingsQuery = {
  queryKey: ["admin", "notification-settings"] as const,
  queryFn: async () => {
    const { data, error } = await supabase.from("notification_settings").select("enabled, email_enabled, browser_enabled, admin_email").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data;
  },
};

function supported() {
  return typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;
}

async function showSystemAlert(o: AlertOrder) {
  const { title, body } = orderAlertText(o);
  // Android Chrome only allows notifications through a service worker.
  const reg = await navigator.serviceWorker.getRegistration(SW_URL) ?? await navigator.serviceWorker.register(SW_URL, { scope: "/admin" });
  await reg.showNotification(title, { body, tag: o.id, icon: "/icons/deshika-192.png", data: { url: `/admin/orders/${o.id}` } });
}

/** Bell in the admin header: watches for new orders while the admin panel is open. */
export function AdminOrderAlerts() {
  const qc = useQueryClient();
  const settings = useQuery(notificationSettingsQuery).data;
  const [deviceOn, setDeviceOn] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const lastSeen = useRef<number | null>(null);
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (st) => st.location.pathname });

  // Seeing the orders list clears the badge.
  useEffect(() => { if (pathname === "/admin/orders") setUnread(0); }, [pathname]);

  // Show the count in the browser tab too.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = unread > 0 ? `(${unread}) ${base}` : base;
  }, [unread, pathname]);

  // Any tap in the admin panel lets the chime play later.
  useEffect(() => {
    const onTap = () => unlockSound();
    window.addEventListener("pointerdown", onTap, { once: true });
    return () => window.removeEventListener("pointerdown", onTap);
  }, []);

  useEffect(() => {
    setPermission(supported() ? Notification.permission : "unsupported");
    setDeviceOn(localStorage.getItem(DEVICE_KEY) === "on");
  }, []);

  const watching = channelOn(settings, "browser");

  useEffect(() => {
    if (!watching) return;
    let stop = false;
    async function tick() {
      if (lastSeen.current === null) {
        const { data } = await supabase.from("orders").select("order_number").order("order_number", { ascending: false }).limit(1).maybeSingle();
        lastSeen.current = data?.order_number ?? 0;
        return;
      }
      const { data } = await supabase.from("orders").select("id, order_number, customer_name, total, is_test").gt("order_number", lastSeen.current).order("order_number").limit(10);
      if (stop || !data?.length) return;
      const fresh = newOrdersSince(data as AlertOrder[], lastSeen.current);
      lastSeen.current = Math.max(lastSeen.current, ...fresh.map((o) => o.order_number));
      void qc.invalidateQueries({ queryKey: ["admin"] });
      if (fresh.length) { setUnread((n) => n + fresh.length); playChime(); }
      for (const o of fresh) {
        const { title, body } = orderAlertText(o);
        toast.success(title, { description: body, action: { label: "Open", onClick: () => window.location.assign(`/admin/orders/${o.id}`) } });
        if (deviceOn && supported() && Notification.permission === "granted") void showSystemAlert(o).catch(() => {});
      }
    }
    void tick();
    const t = setInterval(() => void tick(), POLL_MS);
    // Check straight away when the admin comes back to this tab.
    const onVisible = () => { if (document.visibilityState === "visible") void tick(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", onVisible); };
  }, [watching, deviceOn, qc]);

  async function toggle() {
    unlockSound();
    if (permission === "unsupported") { toast.error("This browser can't show alerts. Use Chrome on your phone or computer."); return; }
    if (deviceOn) { localStorage.removeItem(DEVICE_KEY); setDeviceOn(false); toast("Order alerts turned off on this device."); return; }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result !== "granted") { toast.error("Alerts are blocked. Allow notifications for this site in your browser settings."); return; }
    try {
      await navigator.serviceWorker.register(SW_URL, { scope: "/admin" });
    } catch {
      toast.error("Couldn't turn on alerts. Please try again.");
      return;
    }
    localStorage.setItem(DEVICE_KEY, "on");
    setDeviceOn(true);
    playChime();
    toast.success(watching ? "Order alerts are on for this device." : "Alerts allowed — switch on order notifications in Admin → Settings.");
  }

  if (!settings?.enabled) return null;
  const on = deviceOn && permission === "granted";
  return (
    <div className="flex items-center gap-2">
    {unread > 0 && (
      <button type="button" onClick={() => { setUnread(0); void navigate({ to: "/admin/orders" }); }}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground"
        title="See new orders">
        <span className="tabular-nums">{unread}</span> new {unread === 1 ? "order" : "orders"}
      </button>
    )}
    <button type="button" onClick={toggle} aria-pressed={on} title={on ? "Order alerts on — tap to turn off" : "Turn on new-order alerts on this device"}
      className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${on ? "border-royal/40 bg-tint text-royal" : "text-muted-foreground hover:bg-muted"}`}>
      {on ? <Bell className="size-4" /> : <BellOff className="size-4" />}
      <span className="hidden sm:inline">{on ? "Alerts on" : "Turn on alerts"}</span>
    </button>
    </div>
  );
}
