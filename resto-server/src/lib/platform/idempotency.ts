/**
 * Idempotency support shared by money-moving writes (orders, payments).
 *
 * A key is scoped to (organization, route). The stored response is replayed for
 * the same key + identical request hash; a different body is a conflict.
 */
import { createHash } from "node:crypto"

import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

export function hashRequest(route: string, body: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify({ route, body }))
    .digest("hex")
}

export function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue
}

export function findIdempotentResponse(
  organizationId: string,
  key: string,
  route: string,
) {
  return prisma.idempotencyKey.findUnique({
    where: { organizationId_key_route: { organizationId, key, route } },
    select: { requestHash: true, responseJson: true },
  })
}

export function storeIdempotentResponse(
  tx: Prisma.TransactionClient,
  input: {
    organizationId: string
    key: string
    route: string
    requestHash: string
    response: unknown
  },
) {
  return tx.idempotencyKey.create({
    data: {
      organizationId: input.organizationId,
      key: input.key,
      route: input.route,
      requestHash: input.requestHash,
      responseJson: toJsonValue(input.response),
      expiresAt: new Date(Date.now() + 24 * 3600_000),
    },
  })
}

export function requireIdempotencyKey(key: string | undefined): string {
  if (!key || key.length < 8) {
    throw new Error("IDEMPOTENCY_KEY_REQUIRED")
  }
  return key
}