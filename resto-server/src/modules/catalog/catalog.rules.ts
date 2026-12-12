/**
 * Pure catalog rules: slug derivation and availability semantics.
 */
export function categorySlug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "")
}

export function parseSoldOutUntil(
  available: boolean,
  value: string | null | undefined,
): Date | null {
  if (available) return null
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new RangeError("soldOutUntil must be a valid ISO date")
  }
  return date
}

/**
 * soldOutUntil marks the moment an item becomes available again, so the item
 * is hidden until that time passes.
 */
export function isVisibleToGuests(
  item: { available: boolean; soldOutUntil: Date | null },
  now = new Date(),
): boolean {
  if (!item.available) return false
  return !item.soldOutUntil || item.soldOutUntil.getTime() <= now.getTime()
}
