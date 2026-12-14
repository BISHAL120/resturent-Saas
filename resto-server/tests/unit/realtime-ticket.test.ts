import { afterEach, describe, expect, test } from "vitest"

import {
  consumeRealtimeTicket,
  issueRealtimeTicket,
  resetRealtimeTicketStateForTests,
  verifyRealtimeTicket,
} from "@/modules/realtime/ticket"
import type { RealtimeTicketInput } from "@/modules/realtime/types"

const STAFF: RealtimeTicketInput = {
  kind: "staff",
  organizationId: "org_main",
  userId: "user_1",
  memberId: "member_1",
  roles: ["Admin", "Manager"],
}

const GUEST: RealtimeTicketInput = {
  kind: "guest",
  organizationId: "org_main",
  orderId: "order_1",
  reference: "ORD-ABC123",
}

afterEach(() => {
  resetRealtimeTicketStateForTests()
})

describe("realtime ticket", () => {
  test("signs and verifies staff and guest claims", () => {
    const staff = issueRealtimeTicket(STAFF)
    const staffClaims = verifyRealtimeTicket(staff.ticket)
    expect(staffClaims).toMatchObject({
      kind: "staff",
      organizationId: "org_main",
      userId: "user_1",
      memberId: "member_1",
      roles: ["Admin", "Manager"],
    })
    expect(staff.expiresAt.getTime()).toBeGreaterThan(Date.now())

    const guest = issueRealtimeTicket(GUEST)
    expect(verifyRealtimeTicket(guest.ticket)).toMatchObject({
      kind: "guest",
      organizationId: "org_main",
      orderId: "order_1",
      reference: "ORD-ABC123",
    })
  })

  test("rejects a tampered payload or signature", () => {
    const { ticket } = issueRealtimeTicket(STAFF)
    const [body, signature] = ticket.split(".") as [string, string]

    const tamperedSignature =
      (signature.startsWith("A") ? "B" : "A") + signature.slice(1)
    expect(verifyRealtimeTicket(body + "." + tamperedSignature)).toBeNull()

    const otherBody = Buffer.from(
      JSON.stringify({ kind: "guest", organizationId: "org_evil" }),
    ).toString("base64url")
    expect(verifyRealtimeTicket(otherBody + "." + signature)).toBeNull()

    expect(verifyRealtimeTicket("not-a-ticket")).toBeNull()
    expect(verifyRealtimeTicket(body)).toBeNull()
  })

  test("rejects an expired ticket", () => {
    const { ticket } = issueRealtimeTicket(STAFF, Date.now() - 61_000)
    expect(verifyRealtimeTicket(ticket)).toBeNull()
    expect(consumeRealtimeTicket(ticket)).toBeNull()
  })

  test("a ticket can only be consumed once", () => {
    const { ticket } = issueRealtimeTicket(GUEST)

    expect(verifyRealtimeTicket(ticket)).not.toBeNull()
    expect(consumeRealtimeTicket(ticket)).toMatchObject({ kind: "guest" })
    expect(consumeRealtimeTicket(ticket)).toBeNull()
  })
})
