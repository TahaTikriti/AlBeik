import { CLOSED_CHECK_MS } from '@/lib/hours/closedFor'

export const POLL_MS = 15_000
/** Keep checking every 15 seconds this long after pickup was last open, or staff last used the screen. */
export const BUSY_MS = 60 * 60_000

type Options = {
  /** Loads the orders. */
  load: () => Promise<void>
  /** How long pickup stays closed, or null while orders can come in. A failure counts as open. */
  closedFor: () => Promise<number | null>
  /** Told when checks slow down (true) and when they speed up again (false). */
  onQuiet: (quiet: boolean) => void
}

/**
 * Checks for orders every 15 seconds, also in a hidden tab, so the chime is
 * never late. Each check keeps the database awake, so a screen left on
 * overnight slows to every half hour once pickup has been closed, and the
 * screen untouched, for an hour. It speeds up at opening time, or at once when
 * someone touches the screen or comes back to the tab.
 */
export function watchOrders({ load, closedFor, onQuiet }: Options) {
  let stopped = false
  let busyUntil = Date.now() + BUSY_MS
  let quietUntil = 0

  async function askIfClosed() {
    const wait = await closedFor().catch(() => null)
    // Someone touched the screen while this was on its way.
    if (stopped || Date.now() < busyUntil) return
    if (wait === null) busyUntil = Date.now() + BUSY_MS
    else quietUntil = Date.now() + Math.min(wait, CLOSED_CHECK_MS)
    onQuiet(wait !== null)
  }
  function check() {
    if (Date.now() < quietUntil) return
    void load()
    if (Date.now() >= busyUntil) void askIfClosed()
  }
  function wake() {
    busyUntil = Date.now() + BUSY_MS
    if (Date.now() >= quietUntil) return
    quietUntil = 0
    onQuiet(false)
    void load()
  }
  const onVisibility = () => {
    if (!document.hidden) wake()
  }

  const first = setTimeout(check, 0)
  const timer = setInterval(check, POLL_MS)
  document.addEventListener('visibilitychange', onVisibility)
  document.addEventListener('pointerdown', wake)
  document.addEventListener('keydown', wake)
  return () => {
    stopped = true
    clearTimeout(first)
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    document.removeEventListener('pointerdown', wake)
    document.removeEventListener('keydown', wake)
  }
}
