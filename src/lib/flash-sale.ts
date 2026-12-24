/** Milliseconds left in a flash sale, or 0 when there's no sale or it has ended. */
export function flashSaleRemaining(end: string | null | undefined, now: number): number {
  if (!end) return 0;
  const t = new Date(end).getTime();
  return Number.isNaN(t) ? 0 : Math.max(0, t - now);
}

export function countdownParts(ms: number) {
  const s = Math.floor(ms / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

export function formatCountdown(ms: number) {
  const { days, hours, minutes, seconds } = countdownParts(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${days > 0 ? `${days}d ` : ""}${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
