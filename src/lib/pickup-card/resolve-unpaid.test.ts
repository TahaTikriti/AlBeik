import { afterEach, expect, it, vi } from 'vitest'
import type { CloverConfig } from './config'
import { confirmUnpaid } from './resolve-unpaid'
import { memoryStore } from './store'

const config: CloverConfig = {
  mode: 'clover',
  merchantId: 'M1',
  env: 'sandbox',
  orderTypeId: 'PICKUP',
  publicKey: 'pk',
  privateKey: 'sk',
  restToken: 'token',
}
const id = 'M1:attempt'
afterEach(() => vi.unstubAllGlobals())

it('releases a lost create response only after review and protects against a late charge', async () => {
  const store = memoryStore()
  expect(await confirmUnpaid(store, config, id, 1)).toBe(false)
  await store.claim(id, 'needs-review', true)
  expect(await confirmUnpaid(store, config, id, 1)).toBe(true)
  expect(await store.claim(id, 'pay-started', true)).toBe(false)
  expect(store.summaries.get(id)?.status).toBe('stopped')
})

it.each([
  [{ status: 'paid', charge: 'CHARGE', amount_paid: 100 }, false],
  [{ status: 'created', charge: 'CHARGE', amount_paid: 0 }, false],
  [{ status: 'created' }, false],
  [{ status: 'created', amount_paid: 0 }, true],
  // What Clover's sandbox returns for an unpaid order, and for a paid one.
  [{ object: 'order', amount: 100, currency: 'usd', items: [] }, true],
  [{ object: 'order', amount: 100, currency: 'usd', items: [], charge: 'CHARGE' }, false],
  [{}, false],
])('checks both Clover records before releasing %j', async (state, allowed) => {
  const store = memoryStore()
  await store.claim(id, 'needs-review', true)
  await store.claim(id, 'pay-started', true)
  await store.claim(id, 'order', 'ORDER')
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      Response.json(
        url.includes('expand=payments')
          ? {
              id: 'ORDER',
              orderType: { id: 'PICKUP' },
              paymentState: 'OPEN',
            }
          : { id: 'ORDER', ...state },
      ),
    ),
  )
  expect(await confirmUnpaid(store, config, id, 1).catch(() => false)).toBe(allowed)
  expect(Boolean(await store.read(id, 'stopped'))).toBe(allowed)
})

it('keeps the hold when the order itself carries a payment', async () => {
  const store = memoryStore()
  await store.claim(id, 'needs-review', true)
  await store.claim(id, 'pay-started', true)
  await store.claim(id, 'order', 'ORDER')
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({
        id: 'ORDER',
        amount: 100,
        orderType: { id: 'PICKUP' },
        paymentState: 'OPEN',
        payments: { elements: [{ id: 'PAYMENT' }] },
      }),
    ),
  )
  await expect(confirmUnpaid(store, config, id, 1)).rejects.toThrow('Unpaid order not confirmed')
  expect(await store.read(id, 'stopped')).toBeNull()
})
