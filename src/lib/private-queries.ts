/** Cached data that belongs to one signed-in person and must never be shown to the next one. */
export function isPrivateQueryKey(key: readonly unknown[]): boolean {
  const head = String(key[0] ?? "");
  return head === "account" || head === "wishlist" || head.startsWith("admin");
}
