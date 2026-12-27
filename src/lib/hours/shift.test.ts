import { describe, expect, it } from 'vitest'
import { shiftWindow, updateShift } from './shift'
const hours = [{ days: ['sun' as const], opens: '11:00', closes: '21:00' }]
const zone = 'America/Chicago'
const now = new Date('2026-12-27T18:00:00Z')
describe('Shift controls', () => {
  it('resumes automatically without changing weekly hours', () => {
    const shift = updateShift({}, { action: 'pause', minutes: 15 }, now)
    expect(shiftWindow(hours, zone, 20, now, shift).slot).toEqual({
      open: false,
      opensAt: new Date('2026-12-27T18:15Z'),
    })
    expect(shiftWindow(hours, zone, 20, new Date('2026-12-27T18:15Z'), shift).slot.open).toBe(true)
  })
  it('increases prep and moves cutoff', () => {
    const start = new Date('2026-12-28T02:30Z')
    const busy = updateShift({}, { action: 'busy', minutes: 30 }, start)
    expect(shiftWindow(hours, zone, 20, start, busy)).toMatchObject({
      prep: 35,
      slot: { open: false },
    })
  })
  it('uses the local date for full and partial exceptions', () => {
    const holiday = { date: '2026-12-27', action: 'holiday', opens: '', closes: '' }
    const shift = updateShift({}, holiday, now)
    expect(shiftWindow(hours, zone, 20, now, shift).slot.open).toBe(false)
    expect(
      shiftWindow(
        hours,
        zone,
        20,
        now,
        updateShift(shift, { ...holiday, opens: '11:30', closes: '16:00' }, now),
      ).slot.open,
    ).toBe(true)
    expect(() => updateShift({}, { ...holiday, date: '2026-02-31' }, now)).toThrow()
  })
})
