/**
 * Guest-facing notification emitter.
 *
 * Call sites enqueue only; rendering and delivery happen on the pg-boss worker.
 * Contact details are resolved from the stored order/reservation (plus any
 * explicit input) so a request path never has to query or format messages.
 */
import { logger } from "@/core/logging/logger"
import { prisma } from "@/lib/prisma"
import { JOB_NAMES } from "@/modules/jobs/registry"
import { enqueueJob } from "@/modules/jobs/queue"

import { messagingConfig } from "./registry"
import type {
  GuestContact,
  NotifyGuestInput,
  TemplateData,
} from "./types"

function cleanEmail(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return undefined
  return trimmed.toLowerCase()
}

function cleanPhone(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  if (!trimmed || trimmed.length < 3) return undefined
  return trimmed
}

function cleanName(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

type ResolvedRecipients = {
  email?: string
  phone?: string
  data: TemplateData
}

async function resolveRecipients(
  input: NotifyGuestInput,
): Promise<ResolvedRecipients> {
  let email = cleanEmail(input.contact?.email)
  let phone = cleanPhone(input.contact?.phone)
  let name = cleanName(input.contact?.name)
  const data: TemplateData = {}

  if (input.orderId) {
    const order = await prisma.order.findFirst({
      where: { id: input.orderId, organizationId: input.organizationId },
      select: {
        publicReference: true,
        currency: true,
        guestName: true,
        guestPhone: true,
        customer: { select: { name: true, email: true, phone: true } },
      },
    })
    if (order) {
      data.reference = order.publicReference
      data.currency = order.currency
      name = name ?? cleanName(order.guestName) ?? cleanName(order.customer?.name)
      email = email ?? cleanEmail(order.customer?.email)
      phone =
        phone ??
        cleanPhone(order.guestPhone) ??
        cleanPhone(order.customer?.phone)
    }
  } else if (input.reservationId) {
    const reservation = await prisma.reservation.findFirst({
      where: {
        id: input.reservationId,
        organizationId: input.organizationId,
      },
      select: {
        id: true,
        guestName: true,
        guestPhone: true,
        guestEmail: true,
      },
    })
    if (reservation) {
      data.reference = reservation.id
      name = name ?? cleanName(reservation.guestName)
      email = email ?? cleanEmail(reservation.guestEmail)
      phone = phone ?? cleanPhone(reservation.guestPhone)
    }
  }

  if (name) data.name = name
  return { email, phone, data }
}

/**
 * Enqueue email and/or SMS for a guest. Never throws and never blocks the
 * caller; a missing contact skips that channel.
 */
export async function notifyGuest(input: NotifyGuestInput): Promise<void> {
  try {
    const config = messagingConfig()
    if (!config.enabled) return

    const resolved = await resolveRecipients(input)
    if (!resolved.email && !resolved.phone) return

    const data = { ...resolved.data, ...input.data }
    const enqueue = config.enqueue ?? enqueueJob

    if (resolved.email) {
      await enqueue(
        JOB_NAMES.messagingEmail,
        {
          organizationId: input.organizationId,
          to: resolved.email,
          template: input.template,
          data,
        },
        { singletonKey: input.event + ":email" },
      )
    }

    if (resolved.phone) {
      await enqueue(
        JOB_NAMES.messagingSms,
        {
          organizationId: input.organizationId,
          to: resolved.phone,
          template: input.template,
          data,
        },
        { singletonKey: input.event + ":sms" },
      )
    }
  } catch (error) {
    logger.warn(
      { error, event: input.event },
      "guest notification skipped",
    )
  }
}

export type { GuestContact }
