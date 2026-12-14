import type { Job } from "pg-boss"

import { logger } from "@/core/logging/logger"

import { emailJobPayload, smsJobPayload } from "./contracts"
import { sendEmail, sendSms } from "./service"

export async function handleMessagingEmail(
  jobs: Job<Record<string, unknown>>[],
): Promise<void> {
  for (const job of jobs) {
    const parsed = emailJobPayload.safeParse(job.data)
    if (!parsed.success) {
      logger.warn({ jobId: job.id }, "messaging.email payload rejected")
      continue
    }
    await sendEmail(parsed.data)
  }
}

export async function handleMessagingSms(
  jobs: Job<Record<string, unknown>>[],
): Promise<void> {
  for (const job of jobs) {
    const parsed = smsJobPayload.safeParse(job.data)
    if (!parsed.success) {
      logger.warn({ jobId: job.id }, "messaging.sms payload rejected")
      continue
    }
    await sendSms(parsed.data)
  }
}
