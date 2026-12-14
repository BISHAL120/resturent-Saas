import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"

import { guestTicketContract, staffTicketContract } from "./contracts"
import { guestTicketController, staffTicketController } from "./controller"

/**
 * Ticket issuance only. The upgrade lives on the raw HTTP server at
 * /api/v1/realtime/ws; Express never sees it.
 */
export const realtimeRouter = Router()

realtimeRouter.post(
  "/api/v1/realtime/ticket",
  defineRoute(staffTicketContract, staffTicketController),
)
realtimeRouter.post(
  "/api/v1/realtime/guest-ticket",
  defineRoute(guestTicketContract, guestTicketController),
)
