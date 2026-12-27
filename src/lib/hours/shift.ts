import { isValidTime, pickupWindow, type OpeningHours } from '.'

export type Exception = { date: string; opens: string; closes: string }
export type Shift = {
  scheduling?:boolean
  pauseUntil?: string
  busyUntil?: string
  extra?: number
  holidays?: Exception[]
}
export function updateShift(current: Shift, input: Record<string, unknown>, now: Date): Shift {
  const { action, minutes, date, opens, closes } = input
  const shift = { ...current }
  if(action==='scheduling'&&typeof input.enabled==='boolean')shift.scheduling=input.enabled
  else if (action === 'pause' || action === 'busy') {
    if (typeof minutes !== 'number' || ![0, 15, 30, 60].includes(minutes))
      throw Error('Invalid duration')
    const until = new Date(now.getTime() + minutes * 60000).toISOString()
    if (action === 'pause') shift.pauseUntil = until
    else {
      shift.busyUntil = until
      shift.extra = 15
    }
  } else if (action === 'holiday' || action === 'remove') {
    if (
      typeof date !== 'string' ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      throw Error('Choose a date')
    shift.holidays = (shift.holidays ?? []).filter((h) => h.date !== date)
    if (action === 'holiday') {
      if (
        typeof opens !== 'string' ||
        typeof closes !== 'string' ||
        ((opens || closes) && (!isValidTime(opens) || !isValidTime(closes) || closes <= opens))
      )
        throw Error('Use two times in the same day or leave both blank')
      shift.holidays.push({ date, opens, closes })
      shift.holidays.sort((a, b) => a.date.localeCompare(b.date))
    }
  } else throw Error('Unknown action')
  return shift
}

export function shiftWindow(
  hours: OpeningHours[],
  zone: string,
  base: number,
  now: Date,
  shift: Shift = {},
) {
  const paused = Date.parse(shift.pauseUntil ?? '') > now.getTime()
  const start = paused ? new Date(shift.pauseUntil!) : now
  const busyEnd = Date.parse(shift.busyUntil ?? '')
  const extra = busyEnd > start.getTime() ? (shift.extra ?? 0) : 0
  let slot = pickupWindow(hours, zone, base + extra, start, shift.holidays)
  if (!slot.open && extra && (!slot.opensAt || slot.opensAt.getTime() > busyEnd)) {
    const normal = pickupWindow(hours, zone, base, new Date(busyEnd), shift.holidays)
    slot = normal.open ? { open: false, opensAt: new Date(busyEnd) } : normal
  }
  return {
    prep: base + extra,
    paused,
    slot: paused && slot.open ? { open: false as const, opensAt: start } : slot,
  }
}
