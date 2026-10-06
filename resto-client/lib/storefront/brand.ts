/**
 * Tenant brand resolution for the storefronts.
 *
 * Tenants may set a primary color (admin/organization settings); it is
 * validated before use so nothing but a hex color ever reaches CSS, and
 * the platform default applies when unset or invalid.
 */

export const DEFAULT_BRAND_COLOR = "#E5484D"

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

/** Normalize a tenant-provided hex color to `#rrggbb`, or null when invalid. */
export function normalizeHexColor(
  value: string | null | undefined
): string | null {
  if (!value) return null
  const match = HEX_PATTERN.exec(value.trim())
  if (!match) return null
  let hex = match[1]!.toLowerCase()
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((char) => char + char)
      .join("")
  }
  return `#${hex}`
}

/** Effective primary color — the tenant value when valid, else the default. */
export function resolveBrandColor(value: string | null | undefined): string {
  return normalizeHexColor(value) ?? DEFAULT_BRAND_COLOR
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
}

/**
 * Foreground for text/icons on a brand-colored surface. Keeps CTAs legible
 * for light brands (e.g. yellow) instead of always using white.
 */
export function brandForegroundFor(
  value: string | null | undefined
): "#ffffff" | "#181818" {
  const color = resolveBrandColor(value)
  return relativeLuminance(color) > 0.55 ? "#181818" : "#ffffff"
}
