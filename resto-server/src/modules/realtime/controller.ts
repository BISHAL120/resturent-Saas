import type { z } from "zod"

import { env } from "@/config/env"
import type { Controller } from "@/core/http/define-route"
import { AppError } from "@/lib/platform/errors"
import { orderTokenMatches } from "@/lib/platform/order-token"
import { getGuestOrder } from "@/modules/orders"

import { guestTicketBody } from "./contracts"
import { issueRealtimeTicket } from "./ticket"
import { REALTIME_WS_PATH } from "./ws-server"

export type RealtimeTicketResponse = {
  ticket: string
  expiresAt: Date
  wsPath: string
}

function assertEnabled(): void {
  if (!env().REALTIME_ENABLED) {
    throw new AppError("REALTIME_DISABLED", "Realtime is disabled.")
  }
}

function ticketResponse(input: Parameters<typeof issueRealtimeTicket>[0]): RealtimeTicketResponse {
  const issued = issueRealtimeTicket(input)
  return { ...issued, wsPath: REALTIME_WS_PATH }
}

export const staffTicketController: Controller = async ({ ctx }) => {
  assertEnabled()
  if (!ctx.user || !ctx.member) {
    throw new AppError("UNAUTHENTICATED", "Authentication required.")
  }

  return ticketResponse({
    kind: "staff",
    organizationId: ctx.tenant.id,
    userId: ctx.user.id,
    memberId: ctx.member.id,
    roles: ctx.member.roles,
  })
}

export const guestTicketController: Controller<
  z.infer<typeof guestTicketBody>
> = async ({ ctx, body }) => {
  assertEnabled()

  const order = await getGuestOrder(ctx.tenant.id, body.reference)
  if (!order || !orderTokenMatches(order.guestTokenHash, body.guestToken)) {
    throw new AppError("NOT_FOUND", "Order not found.")
  }

  return ticketResponse({
    kind: "guest",
    organizationId: ctx.tenant.id,
    orderId: order.id,
    reference: order.publicReference,
  })
}
