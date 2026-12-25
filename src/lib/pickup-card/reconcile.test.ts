import { describe, expect, it } from 'vitest'

import { staleAttempts } from './reconcile'

describe('staleAttempts', () => {
  const now = new Date('2026-11-27T17:00:00Z')
  const row = (attemptId: string, status: string, secondsAgo: number) => ({
    attemptId,
    status,
    createdAt: new Date(now.getTime() - secondsAgo * 1000).toISOString(),
  })

  it('picks pending orders older than 30 seconds, oldest first, five at most', () => {
    const rows = [
      row('fresh', 'pending', 10),
      row('paid', 'paid', 600),
      ...Array.from({ length: 7 }, (_, i) => row('old-' + i, 'pending', 60 + i)),
    ]
    expect(staleAttempts(rows, now)).toEqual(['old-6', 'old-5', 'old-4', 'old-3', 'old-2'])
  })

  it('filters preview and other merchants before taking a full batch', () => {
    const rows = [
      ...Array.from({ length: 25 }, (_, i) => row('preview:' + i, 'pending', 900 + i)),
      row('M10:other', 'pending', 800),
      row('M1:new', 'pending', 40),
      row('M1:old', 'pending', 150),
    ]
    expect(staleAttempts(rows, now, 30_000, 1, 'M1:')).toEqual(['M1:old'])
    expect(staleAttempts(rows, now, 30_000, 5, 'M1:')).toEqual(['M1:old', 'M1:new'])
  })

  it('rechecks review and interrupted cleanup without revisiting settled orders', () => {
    const rows = [
      row('M1:review', 'review', 60),
      { ...row('M1:cleanup', 'stopped', 120), cleanupPending: true },
      row('M1:paid', 'paid', 600),
      row('M1:stopped', 'stopped', 600),
      row('M1:recent', 'review', 5),
    ]
    expect(staleAttempts(rows, now, 30_000, 5, 'M1:')).toEqual(['M1:cleanup', 'M1:review'])
  })

  it('ignores rows without a usable date', () => {
    expect(staleAttempts([{ attemptId: 'x', status: 'pending', createdAt: 'nope' }], now)).toEqual(
      [],
    )
  })
})
