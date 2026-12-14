import { PgBoss, type Queue, type SendOptions } from "pg-boss"

import { env } from "@/config/env"
import { logger } from "@/core/logging/logger"
import {
  DEAD_LETTER_QUEUE,
  DEFAULT_RETRY_DELAY_MAX_SECONDS,
  DEFAULT_RETRY_DELAY_SECONDS,
  DEFAULT_SINGLETON_SECONDS,
  getJobDefinition,
  listJobDefinitions,
} from "./registry"

export type JobMode = "off" | "inprocess" | "external"

export type EnqueueOptions = {
  /** Deduplicates identical work. Requires a time window, see `singletonSeconds`. */
  singletonKey?: string
  /** Window in seconds in which the same singletonKey is treated as a duplicate. */
  singletonSeconds?: number
  retryLimit?: number
  retryDelay?: number
  retryBackoff?: boolean
  retryDelayMax?: number
  startAfter?: Date | number | string
}

export type EnqueueResult =
  | { queued: true; id: string; name: string }
  | {
      queued: false
      reason: "disabled" | "duplicate" | "invalid_payload" | "error"
    }

export interface FailedJob {
  id: string
  queue: string
  state: string
  retryCount: number
  createdAt: string
  completedAt: string | null
  sourceQueue: string | null
  sourceJobId: string | null
  error: string | null
  deadLettered: boolean
}

let boss: PgBoss | null = null
let starting: Promise<PgBoss> | null = null

function quoteSchema(schema: string): string {
  // env() restricts JOBS_SCHEMA to a lowercase identifier, so this is safe.
  return `"${schema}"`
}

async function ensureQueues(instance: PgBoss): Promise<void> {
  const e = env()
  await instance.createQueue(DEAD_LETTER_QUEUE, { policy: "standard" })

  for (const definition of listJobDefinitions()) {
    const merged = {
      retryLimit: e.JOBS_RETRY_LIMIT,
      retryDelay: DEFAULT_RETRY_DELAY_SECONDS,
      retryBackoff: true,
      ...definition.queueOptions,
    }
    const queueOptions: Omit<Queue, "name"> = {
      retryLimit: merged.retryLimit,
      retryDelay: merged.retryDelay,
      retryBackoff: merged.retryBackoff,
      deadLetter: DEAD_LETTER_QUEUE,
    }
    if (merged.retryBackoff !== false) {
      queueOptions.retryDelayMax =
        merged.retryDelayMax ?? DEFAULT_RETRY_DELAY_MAX_SECONDS
    }
    await instance.createQueue(definition.name, queueOptions)
  }
}

/**
 * Starts the process-wide pg-boss instance lazily. Queues are created here so
 * that `send()` never races queue creation, and so the worker entrypoint and
 * the API both share one initialization path.
 */
export async function startBoss(): Promise<PgBoss> {
  if (boss) return boss
  if (starting) return starting

  starting = (async () => {
    const e = env()
    const instance = new PgBoss({
      connectionString: e.DATABASE_URL,
      schema: e.JOBS_SCHEMA,
      application_name: "resto-jobs",
      max: Math.max(2, e.JOBS_CONCURRENCY),
    })
    instance.on("error", (error) => logger.error({ error }, "job queue error"))
    await instance.start()
    await ensureQueues(instance)
    boss = instance
    logger.info(
      { schema: e.JOBS_SCHEMA, mode: e.JOBS_MODE },
      "job queue started",
    )
    return instance
  })()

  try {
    return await starting
  } finally {
    starting = null
  }
}

export async function stopBoss(): Promise<void> {
  if (starting) {
    try {
      await starting
    } catch {
      // A failed start has nothing to stop.
    }
  }
  const instance = boss
  boss = null
  if (!instance) return
  try {
    await instance.stop({ graceful: true, timeout: 10_000 })
    logger.info("job queue stopped")
  } catch (error) {
    logger.error({ error }, "job queue stop failed")
  }
}

export function jobsStatus(): { mode: JobMode; started: boolean } {
  return { mode: env().JOBS_MODE, started: boss !== null }
}

/**
 * Enqueues a tenant-scoped job. Never throws into a request path: validation
 * and queue failures are logged and returned as `{ queued: false }`.
 */
export async function enqueueJob(
  name: string,
  payload: unknown,
  options: EnqueueOptions = {},
): Promise<EnqueueResult> {
  const e = env()
  if (e.JOBS_MODE === "off") return { queued: false, reason: "disabled" }

  const definition = getJobDefinition(name)
  if (!definition) {
    logger.warn({ job: name }, "unknown job rejected")
    return { queued: false, reason: "invalid_payload" }
  }

  let data: object
  try {
    const parsed: unknown = definition.payload.parse(payload)
    if (!parsed || typeof parsed !== "object") {
      throw new Error("job payload must be an object")
    }
    data = parsed
  } catch (error) {
    logger.warn({ error, job: name }, "job payload rejected")
    return { queued: false, reason: "invalid_payload" }
  }

  try {
    const instance = await startBoss()
    const retryBackoff = options.retryBackoff ?? true
    const sendOptions: SendOptions = {
      retryLimit: options.retryLimit ?? e.JOBS_RETRY_LIMIT,
      retryDelay: options.retryDelay ?? DEFAULT_RETRY_DELAY_SECONDS,
      retryBackoff,
      deadLetter: DEAD_LETTER_QUEUE,
    }
    if (retryBackoff) {
      sendOptions.retryDelayMax =
        options.retryDelayMax ?? DEFAULT_RETRY_DELAY_MAX_SECONDS
    }
    if (options.startAfter !== undefined) sendOptions.startAfter = options.startAfter
    if (options.singletonKey) {
      sendOptions.singletonKey = options.singletonKey
      sendOptions.singletonSeconds =
        options.singletonSeconds ?? DEFAULT_SINGLETON_SECONDS
    }

    const id = await instance.send(name, data, sendOptions)
    if (!id) return { queued: false, reason: "duplicate" }
    logger.debug({ job: name, jobId: id }, "job enqueued")
    return { queued: true, id, name }
  } catch (error) {
    logger.error({ error, job: name }, "job enqueue failed")
    return { queued: false, reason: "error" }
  }
}

function sanitizeError(value: unknown): string | null {
  if (!value || typeof value !== "object") return null
  const message = (value as { message?: unknown }).message
  if (typeof message !== "string") return null
  return message.slice(0, 500)
}

/**
 * Failed jobs and dead-lettered jobs, newest first. Payloads are intentionally
 * omitted; only ids, state and a truncated error message are returned.
 */
export async function listFailedJobs(limit = 50): Promise<FailedJob[]> {
  const e = env()
  if (e.JOBS_MODE === "off") return []

  const instance = await startBoss()
  const capped = Math.min(Math.max(1, Math.floor(limit)), 100)
  const schema = quoteSchema(e.JOBS_SCHEMA)
  const { rows } = await instance.getDb().executeSql(
    `SELECT id::text AS id, name, state::text AS state,
            retry_count AS "retryCount", created_on AS "createdAt",
            completed_on AS "completedAt", source_name AS "sourceName",
            source_id::text AS "sourceId", output AS "output",
            source_output AS "sourceOutput"
       FROM ${schema}.job
      WHERE state = 'failed' OR name = $1
      ORDER BY created_on DESC
      LIMIT $2`,
    [DEAD_LETTER_QUEUE, capped],
  )

  return rows.map((row): FailedJob => {
    const error =
      sanitizeError(row.sourceOutput) ?? sanitizeError(row.output) ?? null
    return {
      id: String(row.id),
      queue: String(row.name),
      state: row.name === DEAD_LETTER_QUEUE ? "dead_letter" : String(row.state),
      retryCount: Number(row.retryCount ?? 0),
      createdAt: new Date(row.createdAt).toISOString(),
      completedAt: row.completedAt
        ? new Date(row.completedAt).toISOString()
        : null,
      sourceQueue: row.sourceName ? String(row.sourceName) : null,
      sourceJobId: row.sourceId ? String(row.sourceId) : null,
      error,
      deadLettered: row.name === DEAD_LETTER_QUEUE,
    }
  })
}
