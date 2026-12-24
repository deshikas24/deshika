export const CATEGORY_ICON_TYPES = ["image/svg+xml", "image/png", "image/jpeg", "image/webp"];
export const CATEGORY_ICON_MAX = 2 * 1024 * 1024;

export function validateCategoryIcon(file: { type: string; size: number }): string | null {
  if (!CATEGORY_ICON_TYPES.includes(file.type)) return "Use an SVG, PNG, JPG or WebP image.";
  if (file.size > CATEGORY_ICON_MAX) return "Icon must be 2 MB or smaller.";
  return null;
}

/** Categories for the homepage carousel: only those switched on, in display order. */
export function homepageCategories<T extends { show_on_homepage?: boolean; is_active?: boolean; sort_order: number }>(cats: T[]): T[] {
  return cats.filter((c) => c.is_active !== false && c.show_on_homepage !== false).sort((a, b) => a.sort_order - b.sort_order);
}

export const MAX_PRODUCT_IMAGES = 5;

/** Moves the chosen image to the front; the first image is the shop thumbnail. */
export function makePrimary<T>(items: T[], index: number): T[] {
  if (index <= 0 || index >= items.length) return items;
  const next = items.slice();
  const [it] = next.splice(index, 1);
  return [it as T, ...next];
}
