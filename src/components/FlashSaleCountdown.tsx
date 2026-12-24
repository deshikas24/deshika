import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import { flashSaleRemaining, formatCountdown } from "@/lib/flash-sale";

/** Renders nothing until the browser clock is known, so server and browser HTML match. */
export function FlashSaleCountdown({ end, size = "sm" }: { end: string | null | undefined; size?: "sm" | "lg" }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!end) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [end]);
  if (now === null) return null;
  const left = flashSaleRemaining(end, now);
  if (left <= 0) return null;
  return size === "lg" ? (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg bg-primary/15 px-4 py-3 text-brand-deep" role="timer" aria-live="off">
      <Zap className="size-5 fill-primary text-primary" />
      <span className="text-sm font-semibold">Flash sale ends in</span>
      <span className="font-mono text-lg font-bold tabular-nums">{formatCountdown(left)}</span>
    </div>
  ) : (
    <span className="inline-flex items-center gap-1 rounded bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground tabular-nums" role="timer" aria-live="off">
      <Zap className="size-3" />{formatCountdown(left)}
    </span>
  );
}
