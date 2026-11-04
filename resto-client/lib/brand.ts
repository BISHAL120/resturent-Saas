/**
 * Tenant brand colour handling for the guest storefront.
 * Validates hex input and picks a readable foreground.
 */
export type BrandStyle = {
  "--primary": string
  "--primary-foreground": string
}

export function brandStyle(color: string | null | undefined): BrandStyle | undefined {
  if (!color) return undefined
  const hex = color.trim()
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return undefined

  const luminance = relativeLuminance(hex)
  const onDark = contrast(luminance, 0) // #0b0b0b is effectively black
  const onLight = contrast(luminance, 1)

  return {
    "--primary": hex,
    "--primary-foreground": onDark >= onLight ? "#0b0b0b" : "#ffffff",
  }
}

function relativeLuminance(hex: string): number {
  const channel = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

function contrast(a: number, b: number): number {
  const lighter = Math.max(a, b)
  const darker = Math.min(a, b)
  return (lighter + 0.05) / (darker + 0.05)
}