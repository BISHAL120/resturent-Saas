/**
 * SaaS plan catalogue.
 *
 * ⚠️ DEMO DEFAULTS. The amounts below are placeholders so a fresh install and
 * the demo seed work with no configuration. They are NOT final prices. Override
 * them with BILLING_PLANS_JSON (whole catalogue) or the individual
 * BILLING_PLAN_<PLAN>_<INTERVAL>_<CURRENCY> variables in .env.
 *
 * Amounts are integer minor units. A zero amount means "not offered" and a
 * Paddle checkout for a plan/interval without PADDLE_PRICE_* is disabled.
 */
import { z } from "zod"

import { env } from "@/config/env"

import type {
  BillingIntervalName,
  PaymentCurrency,
} from "./types"

export type PlanPrice = {
  amountMinor: number
  paddlePriceId: string | null
}

export type PlanPrices = Record<PaymentCurrency, PlanPrice>

export type Plan = {
  key: string
  name: string
  description: string
  features: string[]
  trialDays: number
  graceDays: number
  prices: Record<BillingIntervalName, PlanPrices>
}

const priceSchema = z
  .object({
    amountMinor: z.number().int().min(0).max(100_000_000),
    paddlePriceId: z.string().trim().max(100).nullable().optional(),
  })
  .strict()

const planSchema = z
  .object({
    key: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(300).default(""),
    features: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
    trialDays: z.number().int().min(0).max(365).optional(),
    graceDays: z.number().int().min(0).max(90).optional(),
    prices: z
      .object({
        monthly: z.object({ BDT: priceSchema, USD: priceSchema }).strict(),
        yearly: z.object({ BDT: priceSchema, USD: priceSchema }).strict(),
      })
      .strict(),
  })
  .strict()

const plansSchema = z.array(planSchema).min(1).max(20)

type DemoDefaults = {
  name: string
  description: string
  features: string[]
  amounts: Record<BillingIntervalName, Record<PaymentCurrency, number>>
  paddlePrices: Record<BillingIntervalName, string>
}

const DEMO_DEFAULTS: Record<string, DemoDefaults> = {
  starter: {
    name: "Starter",
    description: "For a single café or food truck getting organised.",
    features: ["1 location", "Core staff dashboards", "Storefront & QR ordering"],
    amounts: {
      monthly: { BDT: 200_000, USD: 2_900 },
      yearly: { BDT: 2_000_000, USD: 29_000 },
    },
    paddlePrices: { monthly: "", yearly: "" },
  },
  growth: {
    name: "Growth",
    description: "For busy restaurants running full service.",
    features: ["Multiple locations", "Kitchen display & waiter flows", "Priority support"],
    amounts: {
      monthly: { BDT: 400_000, USD: 7_900 },
      yearly: { BDT: 4_000_000, USD: 79_000 },
    },
    paddlePrices: { monthly: "", yearly: "" },
  },
  pro: {
    name: "Pro",
    description: "For groups that need scale and control.",
    features: ["Unlimited locations", "Advanced reporting", "Dedicated onboarding"],
    amounts: {
      monthly: { BDT: 700_000, USD: 14_900 },
      yearly: { BDT: 7_000_000, USD: 149_000 },
    },
    paddlePrices: { monthly: "", yearly: "" },
  },
}

type PlanEnv = ReturnType<typeof env>

function envAmount(
  e: PlanEnv,
  planKey: string,
  interval: BillingIntervalName,
  currency: PaymentCurrency,
  fallback: number,
): number {
  const name =
    `BILLING_PLAN_${planKey.toUpperCase()}_${interval.toUpperCase()}_${currency}` as keyof PlanEnv
  const value = e[name]
  return typeof value === "number" ? value : fallback
}

function envPaddlePrice(
  e: PlanEnv,
  planKey: string,
  interval: BillingIntervalName,
  fallback: string,
): string {
  const name =
    `PADDLE_PRICE_${planKey.toUpperCase()}_${interval.toUpperCase()}` as keyof PlanEnv
  const value = e[name]
  return typeof value === "string" && value.trim() !== "" ? value.trim() : fallback
}

function demoPlan(e: PlanEnv, key: string, defaults: DemoDefaults): Plan {
  const price = (
    interval: BillingIntervalName,
    currency: PaymentCurrency,
  ): PlanPrice => ({
    amountMinor: envAmount(
      e,
      key,
      interval,
      currency,
      defaults.amounts[interval][currency],
    ),
    paddlePriceId:
      envPaddlePrice(e, key, interval, defaults.paddlePrices[interval]) || null,
  })

  return {
    key,
    name: defaults.name,
    description: defaults.description,
    features: [...defaults.features],
    trialDays: e.BILLING_TRIAL_DAYS,
    graceDays: e.BILLING_GRACE_DAYS,
    prices: {
      monthly: { BDT: price("monthly", "BDT"), USD: price("monthly", "USD") },
      yearly: { BDT: price("yearly", "BDT"), USD: price("yearly", "USD") },
    },
  }
}

function configuredPlans(e: PlanEnv): Plan[] {
  const raw = e.BILLING_PLANS_JSON.trim()
  if (raw === "") {
    return Object.entries(DEMO_DEFAULTS).map(([key, defaults]) =>
      demoPlan(e, key, defaults),
    )
  }

  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(raw) as unknown
  } catch {
    throw new Error("BILLING_PLANS_JSON must be valid JSON.")
  }
  const parsed = plansSchema.safeParse(parsedJson)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw new Error(
      "BILLING_PLANS_JSON is invalid" +
        (issue ? ` at ${issue.path.join(".") || "root"}: ${issue.message}` : "."),
    )
  }

  return parsed.data.map((plan) => {
    const key = plan.key.toLowerCase()
    const price = (
      interval: BillingIntervalName,
      currency: PaymentCurrency,
    ): PlanPrice => {
      const entry = plan.prices[interval][currency]
      return {
        amountMinor: entry.amountMinor,
        paddlePriceId: entry.paddlePriceId?.trim() || null,
      }
    }
    return {
      key,
      name: plan.name,
      description: plan.description,
      features: plan.features,
      trialDays: plan.trialDays ?? e.BILLING_TRIAL_DAYS,
      graceDays: plan.graceDays ?? e.BILLING_GRACE_DAYS,
      prices: {
        monthly: { BDT: price("monthly", "BDT"), USD: price("monthly", "USD") },
        yearly: { BDT: price("yearly", "BDT"), USD: price("yearly", "USD") },
      },
    }
  })
}

let cached: Plan[] | null = null
let testPlans: Plan[] | null = null

export function billingPlans(): Plan[] {
  if (testPlans) return testPlans
  if (cached) return cached
  const plans = configuredPlans(env())
  const seen = new Set<string>()
  for (const plan of plans) {
    if (seen.has(plan.key)) {
      throw new Error("Duplicate plan key in billing configuration: " + plan.key)
    }
    seen.add(plan.key)
  }
  cached = plans
  return cached
}

export function resetBillingPlansCache(): void {
  cached = null
}

/** Test-only seam: replace the plan catalogue for one suite. */
export function setBillingPlansForTests(plans: Plan[]): void {
  testPlans = plans
}

export function resetBillingPlansForTests(): void {
  testPlans = null
}

/** Accepts the workspace signup enum (Starter/Growth/Pro) as well as keys. */
export function normalizePlanKey(value: string): string {
  return value.trim().toLowerCase()
}

export function getPlan(key: string | null | undefined): Plan | null {
  if (!key) return null
  const normalized = normalizePlanKey(key)
  return billingPlans().find((plan) => plan.key === normalized) ?? null
}

export function priceFor(
  plan: Plan,
  interval: BillingIntervalName,
  currency: PaymentCurrency,
): PlanPrice | null {
  const price = plan.prices[interval][currency]
  return price.amountMinor > 0 ? price : null
}

export function graceDaysFor(planKey: string | null | undefined): number {
  return getPlan(planKey)?.graceDays ?? env().BILLING_GRACE_DAYS
}

export function trialDaysFor(planKey: string | null | undefined): number {
  return getPlan(planKey)?.trialDays ?? env().BILLING_TRIAL_DAYS
}
