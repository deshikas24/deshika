import { describe, expect, it } from "vitest";
import { isIosSafari, shouldShowInstallBanner } from "@/lib/install-prompt";

const base = { standalone: false, platform: "prompt" as const, dismissedAt: null, now: Date.UTC(2026, 10, 21), path: "/" };
const DAY = 86_400_000;

describe("install banner", () => {
  it("shows on the storefront when installing is possible", () => expect(shouldShowInstallBanner(base)).toBe(true));
  it("hides once the app is installed", () => expect(shouldShowInstallBanner({ ...base, standalone: true })).toBe(false));
  it("hides when the browser cannot install", () => expect(shouldShowInstallBanner({ ...base, platform: "none" })).toBe(false));
  it("stays hidden for 14 days after dismiss", () => {
    expect(shouldShowInstallBanner({ ...base, dismissedAt: base.now - 13 * DAY })).toBe(false);
    expect(shouldShowInstallBanner({ ...base, dismissedAt: base.now - 15 * DAY })).toBe(true);
  });
  it("never shows in admin or checkout", () => {
    expect(shouldShowInstallBanner({ ...base, path: "/admin/orders" })).toBe(false);
    expect(shouldShowInstallBanner({ ...base, path: "/checkout" })).toBe(false);
  });
  it("detects iPhone Safari but not Chrome on iPhone", () => {
    expect(isIosSafari("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit Version/17.0 Mobile Safari/604.1")).toBe(true);
    expect(isIosSafari("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit CriOS/120 Mobile Safari/604.1")).toBe(false);
  });
});
