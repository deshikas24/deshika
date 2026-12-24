// Admin dates: dd/mm/yyyy in Bangladesh time (Asia/Dhaka, UTC+6, no daylight saving).
export const STORE_TZ = "Asia/Dhaka";
const DHAKA_OFFSET_MS = 6 * 3_600_000;

const parts = (iso: string | Date) => {
  const d = new Date(new Date(iso).getTime() + DHAKA_OFFSET_MS);
  const p = (n: number) => String(n).padStart(2, "0");
  return { dd: p(d.getUTCDate()), mm: p(d.getUTCMonth() + 1), yyyy: String(d.getUTCFullYear()), hh: p(d.getUTCHours()), mi: p(d.getUTCMinutes()) };
};

/** 14/11/2026 */
export function formatDate(iso: string | Date) {
  const { dd, mm, yyyy } = parts(iso);
  return `${dd}/${mm}/${yyyy}`;
}
/** 14/11/2026, 22:46 */
export function formatDateTime(iso: string | Date) {
  const { dd, mm, yyyy, hh, mi } = parts(iso);
  return `${dd}/${mm}/${yyyy}, ${hh}:${mi}`;
}
/** 14/11 — short chart label. */
export function formatDayMonth(iso: string | Date) {
  const { dd, mm } = parts(iso);
  return `${dd}/${mm}`;
}
/** Calendar day key in Dhaka time, e.g. "2026-11-14". */
export function dhakaDayKey(iso: string | Date) {
  const { dd, mm, yyyy } = parts(iso);
  return `${yyyy}-${mm}-${dd}`;
}
