import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { BUSY_MS, POLL_MS, watchOrders } from './watchOrders'

const HALF_HOUR = 30 * 60_000
const page = Object.assign(new EventTarget(), { hidden: false })
let stop = () => {}

beforeEach(() => {
  page.hidden = false
  vi.useFakeTimers()
  vi.stubGlobal('document', page)
})
afterEach(() => {
  stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function start(closedFor: () => Promise<number | null>) {
  const load = vi.fn(async () => {})
  const onQuiet = vi.fn()
  stop = watchOrders({ load, closedFor, onQuiet })
  return { load, onQuiet }
}
/** Checks made during `ms`. */
async function checksIn(load: ReturnType<typeof vi.fn>, ms: number) {
  const before = load.mock.calls.length
  await vi.advanceTimersByTimeAsync(ms)
  return load.mock.calls.length - before
}

it('checks every 15 seconds all day while pickup is open, even in a hidden tab', async () => {
  const { load, onQuiet } = start(async () => null)
  page.hidden = true
  await vi.advanceTimersByTimeAsync(0)
  expect(load).toHaveBeenCalledTimes(1)
  expect(await checksIn(load, 12 * BUSY_MS)).toBe((12 * BUSY_MS) / POLL_MS)
  expect(onQuiet).not.toHaveBeenCalledWith(true)
})

it('keeps the full speed if it cannot tell whether pickup is open', async () => {
  const { load } = start(async () => Promise.reject(new Error('offline')))
  await vi.advanceTimersByTimeAsync(2 * BUSY_MS)
  expect(await checksIn(load, BUSY_MS)).toBe(BUSY_MS / POLL_MS)
})

it('slows to every half hour once closed and untouched for an hour', async () => {
  const { load, onQuiet } = start(async () => HALF_HOUR)
  expect(await checksIn(load, BUSY_MS)).toBeGreaterThanOrEqual(BUSY_MS / POLL_MS)
  expect(onQuiet).toHaveBeenLastCalledWith(true)
  expect(await checksIn(load, 8 * BUSY_MS)).toBeLessThanOrEqual(16)
})

it('is back to every 15 seconds at opening time', async () => {
  let wait: number | null = 10 * 60_000
  const { load, onQuiet } = start(async () => wait)
  await vi.advanceTimersByTimeAsync(BUSY_MS)
  expect(onQuiet).toHaveBeenLastCalledWith(true)
  wait = null
  await vi.advanceTimersByTimeAsync(10 * 60_000 + POLL_MS)
  expect(onQuiet).toHaveBeenLastCalledWith(false)
  expect(await checksIn(load, BUSY_MS)).toBe(BUSY_MS / POLL_MS)
})

it.each(['pointerdown', 'keydown', 'visibilitychange'])('wakes at once on %s', async (event) => {
  const { load, onQuiet } = start(async () => HALF_HOUR)
  await vi.advanceTimersByTimeAsync(BUSY_MS + 60_000)
  const before = load.mock.calls.length
  page.dispatchEvent(new Event(event))
  expect(load).toHaveBeenCalledTimes(before + 1)
  expect(onQuiet).toHaveBeenLastCalledWith(false)
  expect(await checksIn(load, 10 * 60_000)).toBe((10 * 60_000) / POLL_MS)
})

it('ignores a closed answer that arrives after someone touched the screen', async () => {
  let answer = (_: number) => {}
  const { onQuiet } = start(() => new Promise<number>((resolve) => (answer = resolve)))
  await vi.advanceTimersByTimeAsync(BUSY_MS)
  page.dispatchEvent(new Event('pointerdown'))
  answer(HALF_HOUR)
  await vi.advanceTimersByTimeAsync(0)
  expect(onQuiet).not.toHaveBeenCalledWith(true)
})

it('stops everything when the screen closes', async () => {
  const { load } = start(async () => HALF_HOUR)
  await vi.advanceTimersByTimeAsync(0)
  stop()
  page.dispatchEvent(new Event('pointerdown'))
  expect(await checksIn(load, BUSY_MS)).toBe(0)
})
