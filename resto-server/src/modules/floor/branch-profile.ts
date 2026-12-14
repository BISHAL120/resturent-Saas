/**
 * Branch storefront profile schemas. Pure module (zod only) shared by the
 * admin update contract, the guest storefront response and the seeder.
 */
import { z } from "zod"

export const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const

export type DayKey = (typeof DAY_KEYS)[number]

const clockTime = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM in 24-hour time.")

const SAFE_PROTOCOLS = new Set(["http:", "https:"])

/**
 * `z.url()` accepts any scheme, including `javascript:` and `data:`. URLs from
 * this schema are rendered into links/images, so only http(s) is allowed.
 */
export const httpUrl = z
  .url()
  .max(1000)
  .refine((value) => {
    try {
      return SAFE_PROTOCOLS.has(new URL(value).protocol)
    } catch {
      return false
    }
  }, "Use an http or https URL.")

export const dayHoursSchema = z
  .object({ open: clockTime, close: clockTime })
  .strict()

export type DayHours = z.infer<typeof dayHoursSchema>

export const openingHoursSchema = z
  .object({
    sun: dayHoursSchema.nullable().optional(),
    mon: dayHoursSchema.nullable().optional(),
    tue: dayHoursSchema.nullable().optional(),
    wed: dayHoursSchema.nullable().optional(),
    thu: dayHoursSchema.nullable().optional(),
    fri: dayHoursSchema.nullable().optional(),
    sat: dayHoursSchema.nullable().optional(),
  })
  .strict()

export type OpeningHours = z.infer<typeof openingHoursSchema>

export const socialLinksSchema = z
  .object({
    website: httpUrl.optional(),
    facebook: httpUrl.optional(),
    instagram: httpUrl.optional(),
    x: httpUrl.optional(),
    tiktok: httpUrl.optional(),
    youtube: httpUrl.optional(),
    whatsapp: httpUrl.optional(),
  })
  .strict()

export type SocialLinks = z.infer<typeof socialLinksSchema>

/** Stored JSON may predate a schema change; never trust it blindly. */
export function normalizeOpeningHours(value: unknown): OpeningHours {
  const parsed = openingHoursSchema.safeParse(value)
  return parsed.success ? parsed.data : {}
}

export function normalizeSocialLinks(value: unknown): SocialLinks {
  const parsed = socialLinksSchema.safeParse(value)
  return parsed.success ? parsed.data : {}
}
