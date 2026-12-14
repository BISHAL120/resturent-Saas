import { afterEach, describe, expect, test } from "vitest"

import { resetEnvCache } from "@/config/env"
import {
  issueQrToken,
  resetQrTokenStateForTests,
  verifyQrToken,
} from "@/modules/qr-tokens/token"

const CLAIMS = {
  organizationId: "org_main",
  branchId: "branch_main",
  tableId: "table_1",
  version: 1,
}

afterEach(() => {
  resetQrTokenStateForTests()
})

describe("qr token", () => {
  test("signs and verifies the table binding", () => {
    const token = issueQrToken(CLAIMS)
    expect(token.split(".")).toHaveLength(2)
    expect(verifyQrToken(token)).toMatchObject({
      organizationId: "org_main",
      branchId: "branch_main",
      tableId: "table_1",
      version: 1,
    })
  })

  test("different versions produce different tokens", () => {
    const first = issueQrToken(CLAIMS)
    const second = issueQrToken({ ...CLAIMS, version: 2 })
    expect(first).not.toBe(second)
    expect(verifyQrToken(second)?.version).toBe(2)
  })

  test("rejects a tampered payload or signature", () => {
    const token = issueQrToken(CLAIMS)
    const [body, signature] = token.split(".") as [string, string]

    const tamperedSignature =
      (signature.startsWith("A") ? "B" : "A") + signature.slice(1)
    expect(verifyQrToken(body + "." + tamperedSignature)).toBeNull()

    const otherBody = Buffer.from(
      JSON.stringify({
        v: 1,
        kind: "qr_table",
        organizationId: "org_evil",
        branchId: "branch_main",
        tableId: "table_1",
        version: 1,
        issuedAt: 0,
      }),
    ).toString("base64url")
    expect(verifyQrToken(otherBody + "." + signature)).toBeNull()

    expect(verifyQrToken("not-a-token")).toBeNull()
    expect(verifyQrToken(body)).toBeNull()
    expect(verifyQrToken("")).toBeNull()
  })

  test("printed tokens have no expiry by default", () => {
    const token = issueQrToken(CLAIMS, Date.now() - 10 * 86_400_000)
    expect(verifyQrToken(token)).not.toBeNull()
  })

  test("an optional ttl adds an exp claim", () => {
    const previous = process.env.QR_TOKEN_TTL_DAYS
    process.env.QR_TOKEN_TTL_DAYS = "1"
    resetEnvCache()
    resetQrTokenStateForTests()

    try {
      const token = issueQrToken(CLAIMS)
      const payload = JSON.parse(
        Buffer.from(token.split(".")[0]!, "base64url").toString("utf8"),
      ) as { exp?: number }
      expect(typeof payload.exp).toBe("number")
      expect(verifyQrToken(token)).not.toBeNull()
      expect(verifyQrToken(token, Date.now() + 2 * 86_400_000)).toBeNull()
    } finally {
      if (previous === undefined) delete process.env.QR_TOKEN_TTL_DAYS
      else process.env.QR_TOKEN_TTL_DAYS = previous
      resetEnvCache()
      resetQrTokenStateForTests()
    }
  })
})
