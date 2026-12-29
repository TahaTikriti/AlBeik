import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { pollWhileVisible } from './pollWhileVisible'

const page = Object.assign(new EventTarget(), { hidden: false })
const show = (visible: boolean) => {
  page.hidden = !visible
  page.dispatchEvent(new Event('visibilitychange'))
}
beforeEach(() => {
  page.hidden = false
  vi.useFakeTimers()
  vi.stubGlobal('document', page)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('stops while the tab is hidden, and checks at once when it returns', async () => {
  const load = vi.fn(async () => {})
  const stop = pollWhileVisible(load, 60_000)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(load).toHaveBeenCalledTimes(2)
  show(false)
  await vi.advanceTimersByTimeAsync(3_600_000)
  expect(load).toHaveBeenCalledTimes(2)
  show(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(load).toHaveBeenCalledTimes(3)
  stop()
  show(false)
  show(true)
  await vi.advanceTimersByTimeAsync(600_000)
  expect(load).toHaveBeenCalledTimes(3)
})

it('never runs two loops when the tab returns during a slow request', async () => {
  let finish = () => {}
  const load = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
  const stop = pollWhileVisible(load, 60_000)
  show(false)
  show(true)
  expect(load).toHaveBeenCalledTimes(1)
  finish()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(load).toHaveBeenCalledTimes(2)
  stop()
})

it('waits for a tab opened in the background to be seen', async () => {
  page.hidden = true
  const load = vi.fn(async () => {})
  const stop = pollWhileVisible(load, 60_000)
  await vi.advanceTimersByTimeAsync(120_000)
  expect(load).not.toHaveBeenCalled()
  show(true)
  expect(load).toHaveBeenCalledTimes(1)
  stop()
})

it('waits as long as the check asks, but a returning tab still checks at once', async () => {
  const load = vi.fn(async (): Promise<number | null> => 1_800_000)
  const stop = pollWhileVisible(load, 60_000)
  await vi.advanceTimersByTimeAsync(1_799_000)
  expect(load).toHaveBeenCalledTimes(1)
  load.mockResolvedValue(null)
  await vi.advanceTimersByTimeAsync(1000)
  expect(load).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(load).toHaveBeenCalledTimes(3)
  load.mockResolvedValue(1_800_000)
  await vi.advanceTimersByTimeAsync(60_000)
  show(false)
  show(true)
  expect(load).toHaveBeenCalledTimes(5)
  stop()
})
