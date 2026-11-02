/**
 * Manager service controls — channel availability, ETA override and
 * operating notices for the current service.
 *
 * Mock-only module state; every change records a manager activity event
 * with its reason so Operations stays auditable (Plan/all/06 pattern).
 */
import { recordManagerEvent } from "./events"

export type OperationsChannel = "dine_in" | "pickup" | "delivery"

export type OperationsNotice = {
  id: string
  text: string
  at: string
  expiresAt: string | null
}

export type OperationsState = {
  channels: Record<OperationsChannel, boolean>
  etaOverrideMinutes: number | null
  notices: OperationsNotice[]
}

let state: OperationsState = {
  channels: { dine_in: true, pickup: true, delivery: true },
  etaOverrideMinutes: null,
  notices: [],
}

let noticeSeq = 0

export function getOperationsState(): OperationsState {
  return {
    channels: { ...state.channels },
    etaOverrideMinutes: state.etaOverrideMinutes,
    notices: state.notices.map((notice) => ({ ...notice })),
  }
}

export function setChannelOpen(
  channel: OperationsChannel,
  open: boolean,
  reason: string
): OperationsState {
  state = { ...state, channels: { ...state.channels, [channel]: open } }
  recordManagerEvent({
    action: open ? "operations.channel_opened" : "operations.channel_paused",
    entityType: "operations",
    entityId: channel,
    reference: channel,
    reason,
    detail: open ? "Accepting orders again" : "New orders paused",
  })
  return getOperationsState()
}

export function setEtaOverride(
  minutes: number | null,
  reason: string
): OperationsState {
  state = { ...state, etaOverrideMinutes: minutes }
  recordManagerEvent({
    action: "operations.eta_override",
    entityType: "operations",
    entityId: "eta",
    reference: "Estimated prep time",
    reason,
    detail:
      minutes == null ? "Default estimate restored" : `Set to +${minutes}m`,
  })
  return getOperationsState()
}

export function addNotice(
  text: string,
  expiresAt: string | null
): OperationsState {
  const notice: OperationsNotice = {
    id: `notice_${++noticeSeq}`,
    text: text.trim(),
    at: new Date().toISOString(),
    expiresAt,
  }
  state = { ...state, notices: [notice, ...state.notices] }
  recordManagerEvent({
    action: "operations.notice_posted",
    entityType: "operations",
    entityId: notice.id,
    reference: "Service notice",
    detail: notice.text,
  })
  return getOperationsState()
}

export function removeNotice(id: string): OperationsState {
  const notice = state.notices.find((entry) => entry.id === id)
  state = {
    ...state,
    notices: state.notices.filter((entry) => entry.id !== id),
  }
  if (notice) {
    recordManagerEvent({
      action: "operations.notice_removed",
      entityType: "operations",
      entityId: notice.id,
      reference: "Service notice",
      detail: notice.text,
    })
  }
  return getOperationsState()
}
