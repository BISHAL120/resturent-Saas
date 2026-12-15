"use client"

/**
 * Owner subscription billing: current plan and access, plan chooser with
 * provider checkout, cancel-at-period-end and invoice history.
 */
import * as React from "react"

import { useSearchParams } from "next/navigation"
import { toast } from "sonner"

import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { extractErrorMessage } from "@/lib/api/client"
import { cn } from "@/lib/utils"

import {
  BILLING_POLL_MAX_MS,
  billingIntervalLabel,
  billingProviderHint,
  billingProviderLabel,
  billingReturnBanner,
  billingStatusLabel,
  formatBillingAmount,
  formatBillingDate,
  planNameFor,
  subscriptionNotice,
  type BillingReturnBanner,
} from "./billing-format"
import {
  useBillingOverview,
  useBillingPlans,
  useCancelBillingSubscription,
  useStartBillingCheckout,
  type BillingCurrency,
  type BillingInterval,
  type BillingOverview,
  type BillingPlan,
} from "./queries/billing"

const INTERVALS: Array<{ id: BillingInterval; label: string }> = [
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
]

const CURRENCIES: Array<{
  id: BillingCurrency
  label: string
  region: "BD" | "GLOBAL"
}> = [
  { id: "BDT", label: "BDT · Bangladesh", region: "BD" },
  { id: "USD", label: "USD · Global", region: "GLOBAL" },
]

export function BillingLive() {
  const searchParams = useSearchParams()
  const billingParam = searchParams.get("billing")
  const [pollExpired, setPollExpired] = React.useState(false)
  const [pollStartedAt] = React.useState<number | null>(() =>
    billingParam ? Date.now() : null
  )
  const returnInFlight = billingParam === "paid" || billingParam === "pending"

  const overview = useBillingOverview({
    poll: returnInFlight && pollStartedAt !== null && !pollExpired,
  })
  const plans = useBillingPlans()

  React.useEffect(() => {
    if (pollStartedAt === null) return
    const timer = window.setTimeout(
      () => setPollExpired(true),
      BILLING_POLL_MAX_MS
    )
    return () => window.clearTimeout(timer)
  }, [pollStartedAt])

  const banner = billingReturnBanner({
    queryParam: billingParam,
    overview: overview.data,
    pollingExpired: pollExpired,
  })

  return (
    <div>
      <PageHeader
        title="Billing"
        subtitle="Subscription plan, hosted checkout and invoice history."
      />

      <div className="space-y-5">
        {banner.tone !== "none" && <ReturnBanner banner={banner} />}

        <SubscriptionSection
          data={overview.data}
          plans={plans.data}
          loading={overview.isPending}
          error={overview.error}
          onRetry={() => void overview.refetch()}
        />

        <PlansSection
          plans={plans.data}
          loading={plans.isPending}
          error={plans.error}
          currentPlanKey={overview.data?.subscription?.planKey ?? null}
          onRetry={() => void plans.refetch()}
        />

        <InvoicesSection
          invoices={overview.data?.invoices}
          plans={plans.data}
        />
      </div>
    </div>
  )
}

function ReturnBanner({ banner }: { banner: BillingReturnBanner }) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-4",
        banner.tone === "success"
          ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700"
          : banner.tone === "error"
            ? "border-destructive/30 bg-destructive/5 text-destructive"
            : "border-primary/30 bg-primary/5 text-foreground"
      )}
    >
      <p className="text-sm font-semibold">{banner.title}</p>
      <p className="mt-1 text-xs opacity-80">{banner.description}</p>
      {banner.polling && (
        <p className="mt-1 text-[11px] opacity-70">
          Checking automatically. This usually takes a few seconds.
        </p>
      )}
    </div>
  )
}

function SubscriptionSection({
  data,
  plans,
  loading,
  error,
  onRetry,
}: {
  data: BillingOverview | undefined
  plans: BillingPlan[] | undefined
  loading: boolean
  error: unknown
  onRetry: () => void
}) {
  if (error) {
    return (
      <section className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
        <h2 className="text-sm font-semibold">Current subscription</h2>
        <p className="mt-2 text-xs text-destructive">
          {error instanceof Error
            ? error.message
            : "Could not load the subscription."}
        </p>
        <Button variant="outline" className="mt-3 rounded-xl" onClick={onRetry}>
          Retry
        </Button>
      </section>
    )
  }

  if (loading || !data) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold">Current subscription</h2>
        <div className="mt-3 h-28 animate-pulse rounded-xl bg-muted/40" />
      </section>
    )
  }

  const subscription = data.subscription
  const status = data.access.status
  const notice = subscriptionNotice(data)
  const planName = planNameFor(
    plans,
    subscription?.planKey ?? data.access.planKey
  )
  const canCancel =
    Boolean(subscription) && status !== "expired" && status !== "cancelled"

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Current subscription</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {subscription
              ? planName +
                " · " +
                billingIntervalLabel(subscription.interval) +
                " · " +
                subscription.currency
              : "No subscription on this workspace yet."}
          </p>
        </div>
        <Badge variant="outline" className="capitalize">
          {billingStatusLabel(status)}
        </Badge>
      </div>

      {notice && (
        <div
          className={cn(
            "mt-4 rounded-xl border px-3 py-2 text-xs",
            notice.tone === "error"
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : notice.tone === "warning"
                ? "border-amber-500/30 bg-amber-500/5 text-amber-700"
                : "border-border bg-muted/40 text-muted-foreground"
          )}
        >
          <p className="font-semibold">{notice.title}</p>
          <p className="mt-0.5 opacity-80">
            {notice.description}
            {notice.date ? " Ends " + formatBillingDate(notice.date) + "." : ""}
          </p>
        </div>
      )}

      {subscription && (
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <Detail label="Plan" value={planName} />
          <Detail
            label="Provider"
            value={billingProviderLabel(subscription.provider)}
          />
          <Detail
            label="Current period ends"
            value={formatBillingDate(subscription.currentPeriodEnd)}
          />
          <Detail
            label="Trial ends"
            value={formatBillingDate(subscription.trialEndsAt)}
          />
          {data.access.graceEndsAt && (
            <Detail
              label="Grace ends"
              value={formatBillingDate(data.access.graceEndsAt)}
            />
          )}
          {subscription.cancelledAt && (
            <Detail
              label="Cancelled at"
              value={formatBillingDate(subscription.cancelledAt)}
            />
          )}
        </dl>
      )}

      {subscription && (status === "cancelled" || canCancel) && (
        <div className="mt-4 border-t border-border pt-4">
          {status === "cancelled" ? (
            <p className="text-xs text-muted-foreground">
              Cancellation is scheduled. Access continues until the current
              period ends.
            </p>
          ) : (
            <CancelSubscription />
          )}
        </div>
      )}
    </section>
  )
}

function CancelSubscription() {
  const cancel = useCancelBillingSubscription()
  const [confirming, setConfirming] = React.useState(false)

  if (!confirming) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="rounded-lg"
        onClick={() => setConfirming(true)}
      >
        Cancel at period end
      </Button>
    )
  }

  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3">
      <p className="text-xs">
        Cancel at the end of the current period? You keep access until then.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant="destructive"
          size="sm"
          className="rounded-lg"
          disabled={cancel.isPending}
          onClick={() =>
            cancel.mutate(undefined, {
              onSuccess: () => {
                setConfirming(false)
                toast.success("Cancellation scheduled.")
              },
              onError: (error) => toast.error(extractErrorMessage(error)),
            })
          }
        >
          {cancel.isPending ? "Cancelling…" : "Yes, cancel"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="rounded-lg"
          disabled={cancel.isPending}
          onClick={() => setConfirming(false)}
        >
          Keep subscription
        </Button>
      </div>
      {cancel.isError && (
        <p className="mt-2 text-xs text-destructive">
          {extractErrorMessage(cancel.error)}
        </p>
      )}
    </div>
  )
}

function PlansSection({
  plans,
  loading,
  error,
  currentPlanKey,
  onRetry,
}: {
  plans: BillingPlan[] | undefined
  loading: boolean
  error: unknown
  currentPlanKey: string | null
  onRetry: () => void
}) {
  const [interval, setInterval] = React.useState<BillingInterval>("monthly")
  const [currency, setCurrency] = React.useState<BillingCurrency>("BDT")
  const checkout = useStartBillingCheckout()
  const [checkoutError, setCheckoutError] = React.useState<string | null>(null)

  function startCheckout(plan: BillingPlan) {
    setCheckoutError(null)
    const price = plan.prices[interval][currency].amountMinor
    if (price === null) return
    const region = CURRENCIES.find((option) => option.id === currency)?.region
    checkout.mutate(
      {
        planKey: plan.key,
        interval,
        currency,
        ...(region ? { region } : {}),
      },
      {
        onSuccess: (result) => {
          if (!result.checkoutUrl) {
            toast.error(
              "The payment provider did not return a checkout link. Nothing was charged."
            )
            return
          }
          window.location.assign(result.checkoutUrl)
        },
        onError: (requestError) => {
          const message = extractErrorMessage(requestError)
          setCheckoutError(message)
          toast.error(message)
        },
      }
    )
  }

  if (error) {
    return (
      <section className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
        <h2 className="text-sm font-semibold">Plans</h2>
        <p className="mt-2 text-xs text-destructive">
          {error instanceof Error
            ? error.message
            : "Could not load the plan catalogue."}
        </p>
        <Button variant="outline" className="mt-3 rounded-xl" onClick={onRetry}>
          Retry
        </Button>
      </section>
    )
  }

  if (loading || !plans) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-semibold">Plans</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-44 animate-pulse rounded-xl bg-muted/40"
            />
          ))}
        </div>
      </section>
    )
  }

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Choose a plan</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {billingProviderHint(currency)} Prices are fetched from the server
            catalogue.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {INTERVALS.map((option) => (
            <Button
              key={option.id}
              size="sm"
              variant={interval === option.id ? "default" : "outline"}
              className="h-8 rounded-lg text-xs"
              onClick={() => setInterval(option.id)}
            >
              {option.label}
            </Button>
          ))}
          {CURRENCIES.map((option) => (
            <Button
              key={option.id}
              size="sm"
              variant={currency === option.id ? "default" : "outline"}
              className="h-8 rounded-lg text-xs"
              onClick={() => setCurrency(option.id)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      {checkoutError && (
        <div className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-700">
          {checkoutError} Nothing was charged. The rest of the billing page
          stays available.
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        {plans.map((plan) => {
          const price = plan.prices[interval][currency].amountMinor
          const pending =
            checkout.isPending &&
            checkout.variables?.planKey === plan.key &&
            checkout.variables?.interval === interval &&
            checkout.variables?.currency === currency
          return (
            <article
              key={plan.key}
              className="flex flex-col rounded-2xl border border-border bg-card p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold">{plan.name}</h3>
                {currentPlanKey === plan.key && (
                  <Badge variant="outline" className="text-[10px]">
                    Current
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {plan.description}
              </p>
              <p className="mt-3 text-2xl font-semibold tabular-nums">
                {price === null
                  ? "Not offered"
                  : formatBillingAmount(price, currency)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {currency} per {interval === "yearly" ? "year" : "month"}
              </p>
              {plan.features.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                  {plan.features.map((feature) => (
                    <li key={feature}>· {feature}</li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-[11px] text-muted-foreground">
                {plan.trialDays}-day trial · {plan.graceDays}-day grace
              </p>
              <Button
                className="mt-3 w-full rounded-xl"
                size="sm"
                disabled={price === null || pending}
                onClick={() => startCheckout(plan)}
              >
                {pending
                  ? "Opening checkout…"
                  : price === null
                    ? "Unavailable"
                    : "Continue to checkout"}
              </Button>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function InvoicesSection({
  invoices,
  plans,
}: {
  invoices: BillingOverview["invoices"] | undefined
  plans: BillingPlan[] | undefined
}) {
  return (
    <section>
      <div className="mb-3">
        <h2 className="text-sm font-semibold">Billing history</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Invoices are confirmed by the provider webhook, not by the return
          redirect.
        </p>
      </div>

      {!invoices ? (
        <div className="h-32 animate-pulse rounded-2xl border border-border bg-muted/30" />
      ) : invoices.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card">
          <EmptyState
            title="No invoices yet"
            description="Plan checkouts and their paid or failed status appear here."
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Plan</th>
                <th className="px-4 py-2.5 font-medium">Amount</th>
                <th className="px-4 py-2.5 font-medium">Currency</th>
                <th className="px-4 py-2.5 font-medium">Provider</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td className="px-4 py-2.5 tabular-nums">
                    {formatBillingDate(invoice.paidAt ?? invoice.createdAt)}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="font-medium">
                      {planNameFor(plans, invoice.planKey)}
                    </span>
                    <span className="ml-1 text-xs text-muted-foreground">
                      {billingIntervalLabel(invoice.interval)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">
                    {formatBillingAmount(invoice.amountMinor, invoice.currency)}
                  </td>
                  <td className="px-4 py-2.5">{invoice.currency}</td>
                  <td className="px-4 py-2.5">
                    {billingProviderLabel(invoice.provider)}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge variant="outline">
                      {billingStatusLabel(invoice.status)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  )
}
