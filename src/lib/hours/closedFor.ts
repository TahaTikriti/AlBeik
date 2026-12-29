/** Longest wait between checks while closed, so changed hours are noticed. */
export const CLOSED_CHECK_MS = 30 * 60_000

/** What /order/pickup/availability answers, as far as the timing of the next check goes. */
export type Availability = {
  open: boolean
  paused: boolean
  opensAt?: string | null
  checkedAt: string
}

/**
 * How long a screen can wait before asking again: until just after opening, at
 * most half an hour. Null while pickup is open or paused (staff can end a pause
 * early). Uses the server's clock, not the device's. Every check wakes the
 * database, which is billed for the time it is awake.
 */
export function closedFor({ open, paused, opensAt, checkedAt }: Availability): number | null {
  if (open || paused) return null
  const untilOpen = Date.parse(opensAt ?? '') - Date.parse(checkedAt)
  if (!Number.isFinite(untilOpen)) return CLOSED_CHECK_MS
  return Math.min(CLOSED_CHECK_MS, Math.max(0, untilOpen) + 1000)
}
