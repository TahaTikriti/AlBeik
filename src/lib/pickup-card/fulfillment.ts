import type { SiteVM } from '@/lib/data/types'
import { pickupWindow } from '@/lib/hours'
import { CardError } from './types'

export const stages = ['new', 'preparing', 'ready', 'completed'] as const
export type Stage = (typeof stages)[number]
export const labels: Record<Stage, string> = {
  new: 'Order received',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  completed: 'Picked up',
}
export function nextStage(current: string) {
  const index = stages.findIndex((s) => s === current)
  return index < 0 ? undefined : stages[index + 1]
}
export function kitchenNote(value: unknown) {
  if (value == null) return ''
  if (typeof value !== 'string' || value.length > 100 || /[\p{Cc}\p{Cf}]/u.test(value))
    throw new CardError('Use a single line of up to 100 characters.', 400, 'not_submitted')
  return value.trim()
}

const step = 15 * 60000
/** A slot is a ready time. Its entire preparation interval must fit one shift. */
export function allowsSlot(site: SiteVM, now: Date, ready: number) {
  const { shift, enabled, prepMinutes } = site.pickup
  if (!enabled || !shift?.scheduling || Date.parse(shift.pauseUntil ?? '') > now.getTime())
    return false
  if (!Number.isFinite(ready) || ready % step || ready > now.getTime() + 86400000) return false
  const prep =
    prepMinutes + (Date.parse(shift.busyUntil ?? '') > now.getTime() ? (shift.extra ?? 0) : 0)
  const start = new Date(ready - prep * 60000)
  if (start.getTime() < now.getTime()) return false
  return pickupWindow(
    site.locations[0]?.openingHours ?? [],
    site.timezone,
    prep,
    start,
    shift.holidays,
  ).open
}
export function slots(site: SiteVM, now: Date) {
  if (!site.pickup.shift?.scheduling) return []
  const first = Math.ceil(now.getTime() / step) * step
  const result: string[] = []
  for (let i = 0; i < 96 && result.length < 24; i++) {
    const at = first + i * step
    if (allowsSlot(site, now, at)) result.push(new Date(at).toISOString())
  }
  return result
}
export function requireSlot(site: SiteVM, now: Date, raw: unknown) {
  if (typeof raw !== 'string' || !allowsSlot(site, now, Date.parse(raw)))
    throw new CardError(
      'That pickup time is unavailable. Choose another time or call us.',
      409,
      'requote',
    )
  return new Date(raw)
}
