import type { z } from "zod"

import type { Controller } from "@/core/http/define-route"

import { qrTokenParams, tableQrParams } from "./contracts"
import {
  getTableQr,
  resolveQrToken,
  revokeTableQrToken,
  rotateTableQrToken,
} from "./service"

export const getTableQrController: Controller<
  unknown,
  unknown,
  z.infer<typeof tableQrParams>
> = async ({ ctx, params }) => getTableQr(ctx, params.tableId)

export const rotateTableQrController: Controller<
  unknown,
  unknown,
  z.infer<typeof tableQrParams>
> = async ({ ctx, params, requestId }) =>
  rotateTableQrToken(ctx, params.tableId, requestId)

export const revokeTableQrController: Controller<
  unknown,
  unknown,
  z.infer<typeof tableQrParams>
> = async ({ ctx, params, requestId }) =>
  revokeTableQrToken(ctx, params.tableId, requestId)

export const publicQrResolveController: Controller<
  unknown,
  unknown,
  z.infer<typeof qrTokenParams>
> = async ({ ctx, params }) => resolveQrToken(ctx, params.token)
