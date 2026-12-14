import "dotenv/config"

import compression from "compression"
import express, { type Request, type Response } from "express"

import { env } from "@/config/env"
import { requestLogger } from "@/core/logging/request-logger"
import { attachRequestId } from "@/core/http/request-context"
import { expressErrorHandler } from "@/core/http/define-route"
import { corsMiddleware } from "@/core/security/cors"
import { securityHeaders } from "@/core/security/headers"
import { jsonBody } from "@/core/security/body"
import { configuredGeneralRateLimit, generalRateLimit } from "@/core/security/rate-limit"
import { mountAuthRoutes } from "@/modules/auth/auth.routes"
import { staffSignupController } from "@/modules/auth/staff-signup.controller"
import { contextController } from "@/modules/context/context.controller"
import { publicTenantController } from "@/modules/context/public-tenant.controller"
import {
  healthController,
  livenessController,
} from "@/modules/health/health.controller"
import { workspaceRouter } from "@/modules/workspaces/workspaces.routes"
import { identityRouter } from "@/modules/identity/identity.routes"
import { catalogRouter } from "@/modules/catalog/catalog.routes"
import { floorRouter } from "@/modules/floor/floor.routes"
import { reservationsRouter } from "@/modules/reservations/reservations.routes"
import { ordersRouter } from "@/modules/orders/orders.routes"
import { serviceRouter } from "@/modules/service/service.routes"
import { inventoryRouter } from "@/modules/inventory/inventory.routes"
import { offersRouter } from "@/modules/offers/offers.routes"
import { crmRouter } from "@/modules/crm/crm.routes"
import { workforceRouter } from "@/modules/workforce/workforce.routes"
import { reportingRouter } from "@/modules/reporting/reporting.routes"
import { paymentsRouter } from "@/modules/payments/payments.routes"
import {
  onlinePaymentsRouter,
  paymentsPlatformRouter,
} from "@/modules/payments-online"
import { realtimeRouter } from "@/modules/realtime"
import { qrTokensRouter } from "@/modules/qr-tokens"
import { storefrontRouter } from "@/modules/storefront/storefront.routes"
import { loyaltyRouter } from "@/modules/loyalty/loyalty.routes"
import { reviewsRouter } from "@/modules/reviews/reviews.routes"
import { notificationsRouter } from "@/modules/notifications/notifications.routes"
import { exportsRouter } from "@/modules/exports/exports.routes"
import { shiftsRouter } from "@/modules/shifts/shifts.routes"

export function createApp() {
  const e = env()
  const app = express()

  app.disable("x-powered-by") // This hide the express app from the request header.
  app.set("trust proxy", e.TRUST_PROXY ? 1 : false)
  app.use(attachRequestId)
  app.use(requestLogger())
  app.use(securityHeaders())
  app.use(corsMiddleware())
  app.use(compression())

  app.get("/api/health/live", livenessController)
  app.get("/api/health", healthController)

  // Provider callbacks need the raw body for signature verification, so they
  // are parsed before the global JSON parser.
  app.use(
    "/api/v1/payments/webhooks",
    express.raw({ type: "*/*", limit: "256kb" }),
  )
  app.use(
    "/api/v1/payments/return",
    express.raw({ type: "*/*", limit: "64kb" }),
  )

  // Auth must run before the JSON parser: Better Auth reads its own body.
  mountAuthRoutes(app)

  app.use(
    "/api/workspaces",
    generalRateLimit("workspace", e.WORKSPACE_RATE_LIMIT),
    workspaceRouter,
  )

  app.use(jsonBody)
  app.use("/api/v1", configuredGeneralRateLimit())
  app.post("/api/v1/auth/staff-signup", staffSignupController)
  app.get("/api/v1/context", contextController)
  app.get("/api/v1/public/tenants/:slug", publicTenantController)

  app.use(identityRouter)
  app.use(catalogRouter)
  app.use(floorRouter)
  app.use(reservationsRouter)
  app.use(ordersRouter)
  app.use(serviceRouter)
  app.use(inventoryRouter)
  app.use(offersRouter)
  app.use(crmRouter)
  app.use(workforceRouter)
  app.use(reportingRouter)
  app.use(paymentsRouter)
  app.use(paymentsPlatformRouter)
  app.use(onlinePaymentsRouter)
  app.use(realtimeRouter)
  app.use(qrTokensRouter)
  app.use(storefrontRouter)
  app.use(loyaltyRouter)
  app.use(reviewsRouter)
  app.use(notificationsRouter)
  app.use(exportsRouter)
  app.use(shiftsRouter)

  app.get("/", (_req: Request, res: Response) => {
    res.status(200).json({
      name: "RestoOS API",
      version: "0.1.0",
      health: "/api/health",
    })
  })

  app.use((req: Request, res: Response) => {
    if (req.path.startsWith("/api/")) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Not found." },
      })
      return
    }
    res.status(404).json({ error: { message: "Not found.", status: 404 } })
  })

  app.use(expressErrorHandler)
  return app
}
