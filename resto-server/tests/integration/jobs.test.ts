import { randomUUID } from "node:crypto"

import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { z } from "zod"

// A per-run schema keeps the suite isolated from any local `pgboss` schema and
// from a previous failed run. It is dropped in afterAll.
const schema = `pgboss_test_${randomUUID().replace(/-/g, "").slice(0, 12)}`
process.env.JOBS_MODE = "inprocess"
process.env.JOBS_SCHEMA = schema
process.env.JOBS_CONCURRENCY = "2"

const { resetEnvCache } = await import("@/config/env")
const { prisma } = await import("@/lib/prisma")
const { enqueueJob, jobsStatus, listFailedJobs } = await import(
  "@/modules/jobs/queue"
)
const {
  JOB_NAMES,
  registerJobDefinitionForTests,
  tenantJobPayload,
} = await import("@/modules/jobs/registry")
const {
  registerJobHandler,
  startJobWorkers,
  stopJobWorkers,
} = await import("@/modules/jobs/handlers")

let idempotentRuns = 0
let flakyAttempts = 0
let flakySucceeded = false

async function waitFor(
  check: () => boolean | Promise<boolean>,
  label: string,
  timeoutMs = 15_000,
): Promise<void> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error(`timed out waiting for ${label}`)
}

async function jobState(id: string): Promise<string | null> {
  const rows = await prisma.$queryRawUnsafe<Array<{ state: string }>>(
    `SELECT state::text AS state FROM "${schema}".job WHERE id = $1::uuid`,
    id,
  )
  return rows[0]?.state ?? null
}

beforeAll(async () => {
  registerJobDefinitionForTests({
    name: "test.idempotent",
    payload: tenantJobPayload({}),
  })
  registerJobDefinitionForTests({
    name: "test.flaky",
    payload: tenantJobPayload({}),
    queueOptions: { retryLimit: 3, retryDelay: 1, retryBackoff: false },
  })
  registerJobDefinitionForTests({
    name: "test.failing",
    payload: tenantJobPayload({ secret: z.string() }),
    queueOptions: { retryLimit: 0, retryDelay: 1, retryBackoff: false },
  })

  registerJobHandler("test.idempotent", async (jobs) => {
    idempotentRuns += jobs.length
  })
  registerJobHandler("test.flaky", async () => {
    flakyAttempts += 1
    if (flakyAttempts === 1) throw new Error("first attempt fails")
    flakySucceeded = true
  })
  registerJobHandler("test.failing", async () => {
    throw new Error("job failed")
  })

  await startJobWorkers()
})

afterAll(async () => {
  await stopJobWorkers()
  await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`)
})

describe("jobs queue", () => {
  test("JOBS_MODE=off makes enqueue a no-op", async () => {
    process.env.JOBS_MODE = "off"
    resetEnvCache()
    try {
      const result = await enqueueJob(JOB_NAMES.systemPing, {
        organizationId: "org_off",
      })
      expect(result).toEqual({ queued: false, reason: "disabled" })
    } finally {
      process.env.JOBS_MODE = "inprocess"
      resetEnvCache()
    }
  })

  test("rejects payloads without organizationId", async () => {
    const result = await enqueueJob(JOB_NAMES.systemPing, {
      message: "missing tenant",
    })
    expect(result).toEqual({ queued: false, reason: "invalid_payload" })
  })

  test("enqueues and processes system.ping end to end", async () => {
    const result = await enqueueJob(JOB_NAMES.systemPing, {
      organizationId: `org_${randomUUID()}`,
      message: "hello",
    })
    expect(result).toMatchObject({ queued: true, name: JOB_NAMES.systemPing })
    if (!result.queued) throw new Error("job was not queued")

    await waitFor(
      async () => (await jobState(result.id)) === "completed",
      "system.ping to complete",
    )
    expect(jobsStatus()).toMatchObject({ mode: "inprocess", started: true })
  })

  test("a duplicate singletonKey is processed only once", async () => {
    const key = `idem_${randomUUID()}`
    const payload = { organizationId: `org_${randomUUID()}` }

    const first = await enqueueJob("test.idempotent", payload, {
      singletonKey: key,
    })
    const second = await enqueueJob("test.idempotent", payload, {
      singletonKey: key,
    })

    expect(first.queued).toBe(true)
    expect(second).toEqual({ queued: false, reason: "duplicate" })

    await waitFor(() => idempotentRuns >= 1, "idempotent job")
    expect(idempotentRuns).toBe(1)
  })

  test("retries a handler that fails once", async () => {
    const result = await enqueueJob(
      "test.flaky",
      { organizationId: `org_${randomUUID()}` },
      { retryLimit: 3, retryDelay: 1, retryBackoff: false },
    )
    expect(result.queued).toBe(true)

    await waitFor(() => flakySucceeded, "flaky job to succeed", 20_000)
    expect(flakyAttempts).toBeGreaterThanOrEqual(2)
  })

  test("dead-letters terminal failures without leaking payloads", async () => {
    const secret = `secret_${randomUUID()}`
    const result = await enqueueJob(
      "test.failing",
      { organizationId: `org_${randomUUID()}`, secret },
      { retryLimit: 0, retryDelay: 1, retryBackoff: false },
    )
    expect(result.queued).toBe(true)

    let rows: Awaited<ReturnType<typeof listFailedJobs>> = []
    await waitFor(async () => {
      rows = await listFailedJobs(50)
      return rows.some((row) => row.sourceQueue === "test.failing")
    }, "dead-lettered job")

    const row = rows.find((item) => item.sourceQueue === "test.failing")
    expect(row).toMatchObject({ deadLettered: true, state: "dead_letter" })
    expect(row?.error).toContain("job failed")
    expect(JSON.stringify(rows)).not.toContain(secret)
  })
})
