"use client"

/**
 * Starts an online checkout and redirects the browser to the provider page.
 * Shared by the checkout screen and the order tracking page.
 */
import * as React from "react"

import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { extractErrorMessage } from "@/lib/api/client"
import { providerPayLabel } from "@/lib/payments"

import { useStartOnlinePayment } from "./queries"
import { savePaymentAttempt } from "./storage"

export function OnlinePaymentButton({
  reference,
  token,
  provider,
  customer,
  className,
  size = "default",
  variant,
}: {
  reference: string
  token: string | null
  provider?: string | null
  customer?: { name?: string; email?: string; phone?: string }
  className?: string
  size?: React.ComponentProps<typeof Button>["size"]
  variant?: React.ComponentProps<typeof Button>["variant"]
}) {
  const start = useStartOnlinePayment()

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={className}
      disabled={start.isPending || !token}
      onClick={() => {
        if (!token) {
          toast.error(
            "This order can only be paid from the device used to place it.",
          )
          return
        }
        start.mutate(
          { reference, token, ...(customer ? { customer } : {}) },
          {
            onSuccess: (attempt) => {
              savePaymentAttempt({
                reference,
                attemptId: attempt.attemptId,
                provider: attempt.provider,
              })
              if (!attempt.checkoutUrl) {
                toast.error(
                  "The payment provider did not return a checkout link. Please try again.",
                )
                return
              }
              window.location.assign(attempt.checkoutUrl)
            },
            onError: (error) => {
              toast.error(extractErrorMessage(error))
            },
          },
        )
      }}
    >
      {start.isPending ? "Opening payment…" : providerPayLabel(provider)}
    </Button>
  )
}
