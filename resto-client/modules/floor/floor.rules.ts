/**
 * Pure floor rules: seatability and transfer guards, kept DB-free.
 */
export const OPEN_STATUS = "open" as const

export function canSeat(
  table: { status: string },
  hasOpenSession: boolean,
): boolean {
  return table.status === "free" && !hasOpenSession
}

export function canTransfer(
  source: { status: string },
  target: { status: string },
  sourceHasSession: boolean,
  targetHasSession: boolean,
): boolean {
  return (
    sourceHasSession &&
    !targetHasSession &&
    target.status === "free" &&
    source.status !== "free"
  )
}
