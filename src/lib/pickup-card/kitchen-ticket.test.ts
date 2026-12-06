import type { PayloadRequest } from 'payload'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { checkKitchenTicket } from './kitchen-ticket'

// The admin has online ordering on (live).
vi.mock('@/lib/data', () => ({ getSite: async () => ({ pickup: { mode: 'clover' } }) }))

const order = { status: 'paid', cloverOrderId: 'ORDER1', attemptId: 'M1:attempt' }
const findByID = vi.fn()
const req = {
  user: { id: 1 },
  routeParams: { id: '12' },
  payload: { findByID },
} as unknown as PayloadRequest
const clover = vi.fn()

describe('staff kitchen ticket lookup', () => {
  beforeEach(() => {
    for (const [key, value] of Object.entries({
      CLOVER_ENV: 'sandbox',
      CLOVER_MERCHANT_ID: 'M1',
      CLOVER_PUBLIC_KEY: 'test',
      CLOVER_PRIVATE_KEY: 'test',
      CLOVER_API_TOKEN: 'test',
      CLOVER_PICKUP_ORDER_TYPE_ID: 'pickup',
    }))
      vi.stubEnv(key, value)
    vi.stubGlobal('fetch', clover)
    findByID.mockResolvedValue(order)
  })
  afterEach(() => {
    vi.clearAllMocks()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it.each([
    [[true, true], 'every item printed'],
    [[true, false], 'some items printed'],
    [[false], 'Printing is unconfirmed'],
    [[undefined], 'Printing is unconfirmed'],
    [[], 'Printing is unconfirmed'],
  ] as [Array<boolean | undefined>, string][])(
    'reports Clover line flags %j',
    async (flags, expected) => {
      clover.mockResolvedValue(Response.json({ elements: flags.map((printed) => ({ printed })) }))
      const response = await checkKitchenTicket(req)
      expect(response.status).toBe(200)
      expect((await response.json()).message).toContain(expected)
      expect(clover).toHaveBeenCalledExactlyOnceWith(
        'https://apisandbox.dev.clover.com/v3/merchants/M1/orders/ORDER1/line_items?limit=1000',
        expect.objectContaining({ method: 'GET' }),
      )
    },
  )

  it('requires staff login before reading any order', async () => {
    expect((await checkKitchenTicket({ ...req, user: null } as PayloadRequest)).status).toBe(401)
    expect(findByID).not.toHaveBeenCalled()
    expect(clover).not.toHaveBeenCalled()
  })

  it('only checks paid orders from the connected merchant', async () => {
    for (const row of [
      { ...order, status: 'pending' },
      { ...order, attemptId: 'M2:attempt' },
    ]) {
      findByID.mockResolvedValueOnce(row)
      expect((await checkKitchenTicket(req)).status).toBe(409)
    }
    expect(clover).not.toHaveBeenCalled()
  })

  it('reports provider failures without retrying or reprinting', async () => {
    clover.mockRejectedValueOnce(new Error('offline'))
    expect((await checkKitchenTicket(req)).status).toBe(503)
    expect(clover).toHaveBeenCalledTimes(1)
  })
})
