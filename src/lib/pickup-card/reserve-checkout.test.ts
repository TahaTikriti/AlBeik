import { expect, it } from 'vitest'

import { reserveCheckout } from './reserve-checkout'
import { memoryStore } from './store'

it('serializes matching checkouts across tabs and holds unresolved reviews', async () => {
  const store = memoryStore()
  const reserve = (id: string) => reserveCheckout(store, 'M1', 'phone', 'basket', id)
  const winners = await Promise.all(['one', 'two'].map(reserve))
  expect(winners.filter(Boolean)).toHaveLength(1)
  const owner = winners[0] ? 'one' : 'two'
  await store.claim('M1:' + owner, 'needs-review', true)
  expect(await reserve('three')).toBe(false)
  expect(await reserveCheckout(store, 'M2', 'phone', 'basket', 'three')).toBe(true)
  await store.claim('M1:' + owner, 'declined', true)
  expect(await reserve('four')).toBe(true)
  expect(await reserve('five')).toBe(false)
})

it('blocks a second tab immediately after a matching paid order, then permits a later reorder', async () => {
  const store = memoryStore()
  const reserve = (id: string) => reserveCheckout(store, 'M1', 'phone', 'basket', id)
  await reserve('one')
  await store.claim('M1:one', 'attempt', { startedAt: new Date().toISOString() })
  await store.claim('M1:one', 'paid', 'charge')
  expect(await reserve('two')).toBe(false)
  store.steps.set(
    'M1:one:attempt',
    JSON.stringify({ startedAt: new Date(Date.now() - 100_000).toISOString() }),
  )
  expect(await reserve('three')).toBe(true)
})
