import { expect, it } from 'vitest'

import { CLOSED_CHECK_MS, closedFor } from './closedFor'

const checkedAt = '2026-12-29T08:00:00.000Z'
const closed = { open: false, paused: false, checkedAt }

it('never slows down while pickup is open or paused', () => {
  expect(closedFor({ open: true, paused: false, checkedAt, opensAt: null })).toBeNull()
  expect(
    closedFor({ open: false, paused: true, checkedAt, opensAt: '2026-12-29T08:15:00.000Z' }),
  ).toBeNull()
})

it('waits half an hour at most, so changed hours are noticed', () => {
  expect(closedFor({ ...closed, opensAt: '2026-12-29T17:00:00.000Z' })).toBe(CLOSED_CHECK_MS)
  expect(closedFor({ ...closed, opensAt: null })).toBe(CLOSED_CHECK_MS)
})

it('checks again just after opening', () => {
  expect(closedFor({ ...closed, opensAt: '2026-12-29T08:10:00.000Z' })).toBe(601_000)
  expect(closedFor({ ...closed, opensAt: checkedAt })).toBe(1000)
})
