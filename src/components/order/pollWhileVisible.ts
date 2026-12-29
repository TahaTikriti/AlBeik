/**
 * Runs `load` now and then `ms` after each run ends, only while the tab is on
 * screen; a tab that comes back checks at once. Each check reads the database,
 * so a forgotten tab must not keep it awake. `load` can return a longer wait
 * before the next check (null for the usual one). Returns the function that stops it.
 */
export function pollWhileVisible(load: () => Promise<number | null | void>, ms: number) {
  let stopped = false
  let running = false
  let timer: ReturnType<typeof setTimeout> | undefined
  async function run() {
    clearTimeout(timer)
    if (stopped || running || document.hidden) return
    running = true
    let wait: number | null | void = null
    try {
      wait = await load()
    } finally {
      running = false
      if (!stopped && !document.hidden) timer = setTimeout(run, wait ?? ms)
    }
  }
  const onVisibility = () => {
    if (document.hidden) clearTimeout(timer)
    else void run()
  }
  document.addEventListener('visibilitychange', onVisibility)
  void run()
  return () => {
    stopped = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
