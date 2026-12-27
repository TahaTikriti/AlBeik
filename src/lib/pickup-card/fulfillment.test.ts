import { expect, it } from 'vitest'
import type { SiteVM } from '@/lib/data/types'
import { slots, requireSlot, kitchenNote, nextStage } from './fulfillment'
const now = new Date('2026-12-27T16:00:00Z')
const site = {
  timezone: 'America/Chicago',
  pickup: { enabled: true, prepMinutes: 20, shift: { scheduling: true } },
  locations: [{ openingHours: [{ days: ['sun'], opens: '11:00', closes: '13:00' }] }],
} as unknown as SiteVM
it('rejects forged times, pause and disabled scheduling on the server', () => {
  expect(slots(site, now)[0]).toBe('2026-12-27T17:30:00.000Z')
  expect(() => requireSlot(site, now, '2026-12-27T17:15Z')).toThrow()
  expect(() => requireSlot(site, now, '2026-12-27T19:15Z')).toThrow()
  for (const shift of [
    {},
    { scheduling: false },
    { scheduling: true, pauseUntil: '2026-12-27T16:30Z' },
    { scheduling: true, holidays: [{ date: '2026-12-27', opens: '', closes: '' }] },
  ]) {
    const off = { ...site, pickup: { ...site.pickup, shift } }
    expect(slots(off, now)).toEqual([])
    expect(() => requireSlot(off, now, '2026-12-27T18:00Z')).toThrow()
  }
})
it('limits instructions and disallows line breaks', () => {
  expect(kitchenNote('  No onions  ')).toBe('No onions')
  expect(() => kitchenNote('a\nb')).toThrow()
  expect(() => kitchenNote('a'.repeat(101))).toThrow()
})
it('moves only one step and stops after collection', () => {
  expect(nextStage('new')).toBe('preparing')
  expect(nextStage('preparing')).toBe('ready')
  expect(nextStage('ready')).toBe('completed')
  expect(nextStage('completed')).toBeUndefined()
  expect(nextStage('unknown')).toBeUndefined()
})
