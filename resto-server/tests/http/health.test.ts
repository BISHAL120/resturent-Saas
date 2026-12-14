import { afterEach, describe, expect, test, vi } from "vitest"
import request from "supertest"

import { createApp } from "@/app"
import { prisma } from "@/lib/prisma"

const app = createApp()

afterEach(() => {
  vi.restoreAllMocks()
})

describe("health and readiness", () => {
  test("readiness reports the database and jobs mode", async () => {
    const res = await request(app).get("/api/health")

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      status: "ok",
      db: "up",
      jobs: { mode: "inprocess" },
    })
    expect(typeof res.body.latencyMs).toBe("number")
    expect(typeof res.body.uptimeSeconds).toBe("number")
  })

  test("readiness returns 503 when the database is down", async () => {
    vi.spyOn(prisma, "$queryRaw").mockRejectedValueOnce(new Error("db down"))

    const res = await request(app).get("/api/health")

    expect(res.status).toBe(503)
    expect(res.body).toMatchObject({ status: "degraded", db: "down" })
  })

  test("liveness stays 200 without querying the database", async () => {
    const spy = vi
      .spyOn(prisma, "$queryRaw")
      .mockRejectedValueOnce(new Error("db down"))

    const res = await request(app).get("/api/health/live")

    expect(res.status).toBe(200)
    expect(res.body.status).toBe("ok")
    expect(spy).not.toHaveBeenCalled()
  })
})
