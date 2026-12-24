/** Pure rules for the "Install Comfort Z App" banner. */
export const INSTALL_DISMISS_KEY = "cz-install-dismissed-at";
export const INSTALL_SNOOZE_DAYS = 14;

export type InstallPlatform = "prompt" | "ios" | "none";

/** Show only when the app isn't already installed, installing is possible, and the shopper hasn't dismissed it in the last 14 days. */
export function shouldShowInstallBanner(opts: { standalone: boolean; platform: InstallPlatform; dismissedAt: number | null; now: number; path: string }): boolean {
  if (opts.standalone || opts.platform === "none") return false;
  if (opts.path.startsWith("/admin") || opts.path.startsWith("/checkout")) return false;
  if (opts.dismissedAt && opts.now - opts.dismissedAt < INSTALL_SNOOZE_DAYS * 86_400_000) return false;
  return true;
}

export function isIosSafari(ua: string): boolean {
  return /iphone|ipad|ipod/i.test(ua) && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
}
