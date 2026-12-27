import { describe, expect, it } from 'vitest'
import { openingDetails } from './opening'

const error = Object.assign(new Error('Closed'), {
  code: 'closed',
  detail: {
    checkedAt: '2026-12-27T16:56:00Z',
    opensAt: '2026-12-27T17:00:00Z',
    timeZone: 'America/Chicago',
  },
})

describe('closed pickup', () => {
  it('shows both times for a customer in Beirut and schedules a server recheck', () => {
    expect(openingDetails(error, 'Asia/Beirut')).toEqual({
      shop: 'Sunday 11:00 AM',
      local: 'Sunday 7:00 PM',
      delay: 240000,
    })
  })
  it('avoids duplicate times in Kansas City', () => {
    expect(openingDetails(error, 'America/Chicago')?.local).toBeNull()
  })
  it('shows the correct weekday across midnight', () => {
    expect(openingDetails(error, 'Asia/Tokyo')?.local).toBe('Monday 2:00 AM')
  })
  it('does not invent hours or schedule a retry for unknown or stale openings', () => {
    expect(openingDetails(new Error('Closed'))).toBeNull()
    expect(
      openingDetails({ ...error, detail: { ...error.detail, opensAt: error.detail.checkedAt } }),
    ).toBeNull()
  })
})
