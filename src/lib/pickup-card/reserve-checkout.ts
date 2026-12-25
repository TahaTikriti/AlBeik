import { createHash } from 'node:crypto'

import type { CheckoutStore } from './store'

/**
 * The server has validated the quote and stored this attempt. Two tabs can
 * have different UUIDs for the same quote. Use a single write-once owner for
 * that phone and quote. A terminal owner gives the next checkout its own slot.
 * A timeout alone is never grounds to collect payment again.
 */
export async function reserveCheckout(
  store: CheckoutStore,
  merchant: string,
  phone: string,
  quote: string,
  attemptId: string,
) {
  const digest = createHash('sha256')
    .update(JSON.stringify([merchant, phone, quote]))
    .digest('hex')
  const key = 'guard:' + digest
  const id = merchant + ':' + attemptId
  let slot = 'first'
  let latest = await store.latestOwner?.(key)
  for (;;) {
    const previous = latest ?? (await store.read<string>(key, slot))
    latest = null
    if (!previous) {
      if (await store.claim(key, slot, id)) return true
      continue // A concurrent checkout claimed this slot.
    }
    if (previous === id) return true
    const terminal = await Promise.all(
      ['declined', 'stopped', 'paid'].map((step) => store.read(previous, step)),
    )
    if (!terminal.some(Boolean)) return false
    // A second tab may finish tokenizing just after the first tab's success.
    if (terminal[2]) {
      const attempt = await store.read<{ startedAt?: string }>(previous, 'attempt')
      if (attempt?.startedAt && Date.now() - Date.parse(attempt.startedAt) < 90_000) return false
    }
    slot = previous
  }
}
