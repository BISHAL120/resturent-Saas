/** Pure helpers for the guest storefront: menu filtering, featured items and labels. */

export type WeekdayKey = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat"

export type DayHours = { open: string; close: string }

export type OpeningHours = Partial<Record<WeekdayKey, DayHours | null>>

export type SocialLinks = Partial<
  Record<
    "website" | "facebook" | "instagram" | "x" | "tiktok" | "youtube" | "whatsapp",
    string
  >
>

export const WEEKDAY_ORDER: readonly WeekdayKey[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
]

export const WEEKDAY_LABEL: Record<WeekdayKey, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
}

export const SOCIAL_LINKS: ReadonlyArray<{
  key: keyof SocialLinks
  label: string
}> = [
  { key: "website", label: "Website" },
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "x", label: "X" },
  { key: "tiktok", label: "TikTok" },
  { key: "youtube", label: "YouTube" },
  { key: "whatsapp", label: "WhatsApp" },
]

export function filterMenuItems<
  T extends { name: string; description?: string | null },
>(items: readonly T[], query: string): T[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return [...items]
  return items.filter((item) => {
    return (
      item.name.toLowerCase().includes(needle) ||
      (item.description ?? "").toLowerCase().includes(needle)
    )
  })
}

export function featuredItems<T extends { featured: boolean }>(
  categories: ReadonlyArray<{ items: readonly T[] }>,
  limit = 6,
): T[] {
  return categories
    .flatMap((category) => category.items)
    .filter((item) => item.featured)
    .slice(0, limit)
}

export function socialEntries(
  links: SocialLinks | null | undefined,
): Array<{ key: keyof SocialLinks; label: string; href: string }> {
  if (!links) return []
  const entries: Array<{ key: keyof SocialLinks; label: string; href: string }> = []
  for (const link of SOCIAL_LINKS) {
    const href = links[link.key]?.trim()
    if (href) entries.push({ key: link.key, label: link.label, href })
  }
  return entries
}

export function fulfillmentLabel(channel: string): string {
  if (channel === "dine_in") return "Dine-in"
  if (channel === "takeaway") return "Takeaway"
  if (channel === "delivery") return "Delivery"
  return channel
}

export function nextOpeningLabel(
  nextOpenAt: string | null,
  timezone: string,
): string | null {
  if (!nextOpenAt) return null
  const date = new Date(nextOpenAt)
  if (Number.isNaN(date.getTime())) return null
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: timezone,
    }).format(date)
  } catch {
    return date.toISOString()
  }
}

export function mapsHref(address: string): string {
  return "https://maps.google.com/?q=" + encodeURIComponent(address)
}
