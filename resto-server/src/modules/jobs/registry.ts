import { z } from "zod"

import {
  emailJobPayload,
  smsJobPayload,
} from "@/modules/messaging/contracts"

/**
 * Job names are also pg-boss queue names. Every job is tenant-scoped: the
 * payload must carry an `organizationId`, which the notifications/audit trails
 * rely on when a job runs outside a request context.
 */
export const JOB_NAMES = {
  systemPing: "system.ping",
  messagingEmail: "messaging.email",
  messagingSms: "messaging.sms",
} as const

export const DEAD_LETTER_QUEUE = "jobs.dead"

export interface JobQueueOptions {
  retryLimit?: number
  retryDelay?: number
  retryBackoff?: boolean
  retryDelayMax?: number
  expireInSeconds?: number
}

export interface JobDefinition {
  name: string
  payload: z.ZodType
  queueOptions?: JobQueueOptions
}

export const DEFAULT_RETRY_DELAY_SECONDS = 1
export const DEFAULT_RETRY_DELAY_MAX_SECONDS = 300
export const DEFAULT_SINGLETON_SECONDS = 60

const systemPingPayload = z.object({
  organizationId: z.string().min(1),
  message: z.string().max(500).optional(),
})

const definitions = new Map<string, JobDefinition>()

function defaultDefinitions(): Map<string, JobDefinition> {
  return new Map([
    [JOB_NAMES.systemPing, { name: JOB_NAMES.systemPing, payload: systemPingPayload }],
    [
      JOB_NAMES.messagingEmail,
      { name: JOB_NAMES.messagingEmail, payload: emailJobPayload },
    ],
    [
      JOB_NAMES.messagingSms,
      { name: JOB_NAMES.messagingSms, payload: smsJobPayload },
    ],
  ])
}

definitions.clear()
for (const [name, definition] of defaultDefinitions()) {
  definitions.set(name, definition)
}

export function tenantJobPayload<T extends z.ZodRawShape>(shape: T) {
  return z.object({ organizationId: z.string().min(1) }).extend(shape)
}

export function getJobDefinition(name: string): JobDefinition | undefined {
  return definitions.get(name)
}

export function listJobDefinitions(): JobDefinition[] {
  return [...definitions.values()]
}

/**
 * Test-only seam: lets a test register an extra job name and payload schema
 * before the worker runtime starts. Production code registers jobs by adding to
 * `defaultDefinitions`.
 */
export function registerJobDefinitionForTests(definition: JobDefinition): void {
  definitions.set(definition.name, definition)
}

export function resetJobRegistryForTests(): void {
  definitions.clear()
  for (const [name, definition] of defaultDefinitions()) {
    definitions.set(name, definition)
  }
}
