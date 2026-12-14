import { beforeEach, describe, expect, test } from "vitest"

import type { EnqueueOptions, EnqueueResult } from "@/modules/jobs/queue"
import {
  notifyGuest,
  resetMessagingConfigForTests,
  setMessagingConfigForTests,
} from "@/modules/messaging"

type EnqueueFn = (
  name: string,
  payload: unknown,
  options?: EnqueueOptions,
) => Promise<EnqueueResult>

type Call = { name: string; payload: any; options?: EnqueueOptions }

let calls: Call[] = []

const enqueue: EnqueueFn = async (name, payload, options) => {
  calls.push({ name, payload, options })
  return { queued: true, id: "job-" + calls.length, name }
}

function configure(extra?: { enabled?: boolean }): void {
  setMessagingConfigForTests({
    enabled: extra?.enabled ?? true,
    enqueue,
    log: () => {},
  })
}

beforeEach(() => {
  calls = []
  resetMessagingConfigForTests()
  configure()
})

describe("notifyGuest", () => {
  test("enqueues one email and one sms with per-channel singleton keys", async () => {
    await notifyGuest({
      organizationId: "org_1",
      event: "order-confirmation:ord_1",
      template: "order_confirmation",
      contact: {
        name: "Ayesha",
        email: "guest@example.com",
        phone: "+8801700000089",
      },
      data: { reference: "ORD-1" },
    })

    expect(calls).toHaveLength(2)
    const email = calls.find((call) => call.name === "messaging.email")
    const sms = calls.find((call) => call.name === "messaging.sms")

    expect(email?.payload).toMatchObject({
      organizationId: "org_1",
      to: "guest@example.com",
      template: "order_confirmation",
      data: { reference: "ORD-1", name: "Ayesha" },
    })
    expect(email?.options?.singletonKey).toBe("order-confirmation:ord_1:email")
    expect(sms?.options?.singletonKey).toBe("order-confirmation:ord_1:sms")
    expect(sms?.payload).toMatchObject({
      organizationId: "org_1",
      to: "+8801700000089",
    })
  })

  test("repeated emits use the same singleton keys so the queue dedupes them", async () => {
    const input = {
      organizationId: "org_1",
      event: "order-status:ord_1:ready",
      template: "order_status" as const,
      contact: { email: "guest@example.com" },
      data: { reference: "ORD-1", status: "ready" },
    }

    await notifyGuest(input)
    await notifyGuest(input)

    expect(calls).toHaveLength(2)
    expect(calls[0]!.options?.singletonKey).toBe("order-status:ord_1:ready:email")
    expect(calls[1]!.options?.singletonKey).toBe("order-status:ord_1:ready:email")
  })

  test("skips silently when there is no contact", async () => {
    await notifyGuest({
      organizationId: "org_1",
      event: "order-confirmation:ord_1",
      template: "order_confirmation",
      contact: { name: "No contact" },
      data: { reference: "ORD-1" },
    })

    expect(calls).toHaveLength(0)
  })

  test("does nothing when messaging is disabled", async () => {
    configure({ enabled: false })
    await notifyGuest({
      organizationId: "org_1",
      event: "order-confirmation:ord_1",
      template: "order_confirmation",
      contact: { email: "guest@example.com" },
    })

    expect(calls).toHaveLength(0)
  })

  test("only enqueues the channels that have a contact", async () => {
    await notifyGuest({
      organizationId: "org_1",
      event: "reservation-confirmed:res_1",
      template: "reservation_confirmation",
      contact: { phone: "+8801700000089" },
      data: { status: "confirmed" },
    })

    expect(calls).toHaveLength(1)
    expect(calls[0]!.name).toBe("messaging.sms")
  })
})
