import { orderLabel } from "./order-rules";

export type AlertOrder = { id: string; order_number: number; customer_name: string; total: number; is_test: boolean };

/** Orders newer than the last one already announced, oldest first. */
export function newOrdersSince(orders: AlertOrder[], lastSeen: number): AlertOrder[] {
  return orders.filter((o) => o.order_number > lastSeen).sort((a, b) => a.order_number - b.order_number);
}

/** Text for the phone/browser alert. */
export function orderAlertText(o: AlertOrder): { title: string; body: string } {
  const amount = `৳${Math.round(Number(o.total)).toLocaleString("en-US")}`;
  return {
    title: `${o.is_test ? "Test order" : "New order"} ${orderLabel(o)}`,
    body: `${o.customer_name} · ${amount}`,
  };
}

export function isAdminEmail(v: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) && v.trim().length <= 254;
}

export type NotificationSettings = { enabled: boolean; email_enabled: boolean; browser_enabled: boolean; admin_email: string | null };

/** Master switch wins: a channel only fires when both it and the master switch are on. */
export function channelOn(s: NotificationSettings | null | undefined, channel: "email" | "browser"): boolean {
  if (!s?.enabled) return false;
  return channel === "email" ? s.email_enabled && !!s.admin_email : s.browser_enabled;
}
