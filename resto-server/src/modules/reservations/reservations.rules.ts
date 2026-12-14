/**
 * Pure reservation rules: overlap detection and allowed transitions.
 */
export const ACTIVE_RESERVATION_STATUSES = ["pending", "confirmed", "seated"] as const

export type ReservationStatusValue =
  | "pending"
  | "confirmed"
  | "seated"
  | "completed"
  | "cancelled"
  | "no_show"

export type ReservationWindow = {
  reservationAt: Date | string
  durationMinutes: number
}

export function reservationEnd(window: ReservationWindow): number {
  return (
    new Date(window.reservationAt).getTime() + window.durationMinutes * 60_000
  )
}

/** Half-open interval overlap: [start, end) across both bookings. */
export function overlaps(a: ReservationWindow, b: ReservationWindow): boolean {
  const aStart = new Date(a.reservationAt).getTime()
  const bStart = new Date(b.reservationAt).getTime()
  return aStart < reservationEnd(b) && bStart < reservationEnd(a)
}

export function canConfirm(status: string): boolean {
  return status === "pending"
}

export function canSeat(status: string): boolean {
  return status === "pending" || status === "confirmed"
}

export function canCancel(status: string): boolean {
  return ["pending", "confirmed", "seated", "no_show"].includes(status)
}
