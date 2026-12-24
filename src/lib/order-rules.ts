// Pure order rules shared by admin pages, dashboard and tests.
export const ORDER_STATUSES = ["pending", "confirmed", "shipped", "delivered", "cancelled", "returned"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value);
}

type SaleLike = { total: number | string; status: string; is_test?: boolean | null };

/** Statuses that never count as a sale. */
export const NON_SALE_STATUSES = ["cancelled", "returned"] as const;

/** A real (non-test) order that hasn't been cancelled or returned. */
export function countsAsSale(o: { status: string; is_test?: boolean | null }) {
  return !o.is_test && !(NON_SALE_STATUSES as readonly string[]).includes(o.status);
}

/** Sum of order totals, excluding test, cancelled and returned orders. */
export function totalSales(orders: SaleLike[]) {
  return orders.filter(countsAsSale).reduce((sum, o) => sum + Number(o.total), 0);
}

/** Money from delivered real orders. */
export function deliveredSales(orders: SaleLike[]) {
  return orders.filter((o) => countsAsSale(o) && o.status === "delivered").reduce((sum, o) => sum + Number(o.total), 0);
}

/** Money from real orders still on the way (not delivered, cancelled or returned). */
export function pendingSales(orders: SaleLike[]) {
  return orders.filter((o) => countsAsSale(o) && o.status !== "delivered").reduce((sum, o) => sum + Number(o.total), 0);
}

/** Short order number shown to people, e.g. DK-1001. The UUID stays the real ID. */
export function orderLabel(o: { id: string; order_number?: number | null }) {
  return o.order_number ? `DK-${o.order_number}` : `#${o.id.slice(0, 8)}`;
}

export type OrderKind = "all" | "real" | "test";
export function filterOrdersByKind<T extends { is_test?: boolean | null }>(orders: T[], kind: OrderKind) {
  return kind === "all" ? orders : orders.filter((o) => (kind === "test" ? !!o.is_test : !o.is_test));
}

/** Distinct customers (by phone) among real orders. */
export function uniqueCustomers(orders: { phone?: string | null; is_test?: boolean | null }[]) {
  return new Set(orders.filter((o) => !o.is_test && o.phone).map((o) => o.phone!.replace(/\D/g, "").slice(-11))).size;
}

