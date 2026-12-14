import type { Job } from "pg-boss"

import { env } from "@/config/env"
import { logger } from "@/core/logging/logger"
import {
  handleMessagingEmail,
  handleMessagingSms,
} from "@/modules/messaging/handlers"
import { startBoss, stopBoss } from "./queue"
import { getJobDefinition, JOB_NAMES } from "./registry"

export type JobHandler = (
  jobs: Job<Record<string, unknown>>[],
) => Promise<unknown>

const handlers = new Map<string, JobHandler>()

async function systemPingHandler(
  jobs: Job<Record<string, unknown>>[],
): Promise<void> {
  for (const job of jobs) {
    logger.info(
      {
        jobId: job.id,
        job: job.name,
        organizationId: job.data?.organizationId,
        message: job.data?.message,
      },
      "system.ping processed",
    )
  }
}

function defaultHandlers(): Map<string, JobHandler> {
  return new Map([
    [JOB_NAMES.systemPing, systemPingHandler],
    [JOB_NAMES.messagingEmail, handleMessagingEmail],
    [JOB_NAMES.messagingSms, handleMessagingSms],
  ])
}

handlers.clear()
for (const [name, handler] of defaultHandlers()) handlers.set(name, handler)

/** Test-only seam: override or add a handler before `startJobWorkers()`. */
export function registerJobHandler(name: string, handler: JobHandler): void {
  handlers.set(name, handler)
}

export function resetJobHandlersForTests(): void {
  handlers.clear()
  for (const [name, handler] of defaultHandlers()) handlers.set(name, handler)
}

let workersStarted = false
let startingWorkers: Promise<void> | null = null

export async function startJobWorkers(): Promise<void> {
  if (workersStarted) return
  if (startingWorkers) return startingWorkers

  startingWorkers = (async () => {
    const e = env()
    const instance = await startBoss()

    for (const [name, handler] of handlers) {
      if (!getJobDefinition(name)) {
        logger.warn({ job: name }, "handler registered for unknown job")
        continue
      }
      await instance.work(name, {
        localConcurrency: e.JOBS_CONCURRENCY,
        pollingIntervalSeconds: 0.5,
      }, handler)
    }

    workersStarted = true
    logger.info(
      { jobs: [...handlers.keys()], concurrency: e.JOBS_CONCURRENCY },
      "job workers started",
    )
  })()

  try {
    await startingWorkers
  } finally {
    startingWorkers = null
  }
}

export async function stopJobWorkers(): Promise<void> {
  workersStarted = false
  await stopBoss()
}
