import { Router } from "express"

import { defineRoute } from "@/core/http/define-route"

import {
  getTableQrContract,
  publicQrResolveContract,
  revokeTableQrContract,
  rotateTableQrContract,
} from "./contracts"
import {
  getTableQrController,
  publicQrResolveController,
  revokeTableQrController,
  rotateTableQrController,
} from "./controller"

export const qrTokensRouter = Router()

qrTokensRouter.get(
  "/api/v1/admin/tables/:tableId/qr",
  defineRoute(getTableQrContract, getTableQrController),
)
qrTokensRouter.post(
  "/api/v1/admin/tables/:tableId/qr",
  defineRoute(rotateTableQrContract, rotateTableQrController),
)
qrTokensRouter.post(
  "/api/v1/admin/tables/:tableId/qr/revoke",
  defineRoute(revokeTableQrContract, revokeTableQrController),
)
qrTokensRouter.get(
  "/api/v1/public/qr/:token",
  defineRoute(publicQrResolveContract, publicQrResolveController),
)
