import { describe, expect, it } from "vitest";
import { isPrivateQueryKey } from "@/lib/private-queries";
import { channelOn, newOrdersSince, orderAlertText, isAdminEmail } from "@/lib/order-alerts";

const base = { enabled: true, email_enabled: true, browser_enabled: true, admin_email: "owner@gmail.com" };

describe("signing out clears the previous person's account data", () => {
  it("treats account, wishlist and admin data as private", () => {
    expect(isPrivateQueryKey(["account", "u1", "dashboard"])).toBe(true);
    expect(isPrivateQueryKey(["wishlist"])).toBe(true);
    expect(isPrivateQueryKey(["admin-coupons"])).toBe(true);
  });
  it("keeps public shop data", () => {
    expect(isPrivateQueryKey(["catalog"])).toBe(false);
    expect(isPrivateQueryKey(["storefront-settings"])).toBe(false);
  });
});

describe("admin notification master switch", () => {
  it("turning the master switch off stops email and browser alerts", () => {
    const off = { ...base, enabled: false };
    expect(channelOn(off, "email")).toBe(false);
    expect(channelOn(off, "browser")).toBe(false);
  });
  it("email alerts need an address", () => {
    expect(channelOn({ ...base, admin_email: null }, "email")).toBe(false);
    expect(channelOn(base, "email")).toBe(true);
  });
  it("each channel can be switched off alone", () => {
    expect(channelOn({ ...base, browser_enabled: false }, "browser")).toBe(false);
    expect(channelOn({ ...base, browser_enabled: false }, "email")).toBe(true);
  });
  it("rejects a bad alert email", () => {
    expect(isAdminEmail("owner@gmail.com")).toBe(true);
    expect(isAdminEmail("owner@gmail")).toBe(false);
  });
});

describe("new order alerts", () => {
  const o = (n: number) => ({ id: `id${n}`, order_number: n, customer_name: "Rahim", total: 1250, is_test: false });
  it("only announces orders after the last one seen, oldest first", () => {
    expect(newOrdersSince([o(1007), o(1005), o(1006)], 1005).map((x) => x.order_number)).toEqual([1006, 1007]);
  });
  it("shows the short order number and amount", () => {
    expect(orderAlertText(o(1006))).toEqual({ title: "New order DK-1006", body: "Rahim · ৳1,250" });
  });
});
