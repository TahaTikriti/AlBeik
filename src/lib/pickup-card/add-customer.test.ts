import { afterEach, describe, expect, it, vi } from 'vitest'

import { addCustomer } from './add-customer'
import type { CardConfig } from './config'

const background = vi.hoisted(() => [] as Promise<unknown>[])
vi.mock('next/server', () => ({ after: (task: () => Promise<unknown>) => void background.push(task()) }))

const config: CardConfig = {
  mode: 'clover',
  env: 'sandbox',
  merchantId: 'M1',
  publicKey: 'pk',
  privateKey: 'ek',
  restToken: 'rest',
  orderTypeId: 'PICKUP',
}
const order = {
  status: 'paid',
  printStatus: 'requested',
  cloverOrderId: 'ORDER1',
  pickupName: 'Sara Al Haddad',
  phone: '+18162161703',
} as const

function mockClover(existing: { id: string }[], status = 200) {
  const requests: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (value: string, init: RequestInit) => {
      const url = new URL(value)
      requests.push({
        method: init.method ?? 'GET',
        path: url.pathname + decodeURIComponent(url.search),
        body: init.body ? JSON.parse(String(init.body)) : undefined,
      })
      if (init.method === 'GET') return Response.json({ elements: existing }, { status })
      return Response.json({ id: url.pathname.endsWith('/customers') ? 'NEW1' : 'ORDER1' }, { status })
    }),
  )
  return requests
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  background.length = 0
})

describe('addCustomer', () => {
  it('adds a new customer and puts them on the order', async () => {
    const requests = mockClover([])
    void addCustomer(config)(order)
    await Promise.all(background)
    expect(requests).toEqual([
      { method: 'GET', path: '/v3/merchants/M1/customers?limit=1&filter=phoneNumber=8162161703', body: undefined },
      {
        method: 'POST',
        path: '/v3/merchants/M1/customers',
        body: {
          firstName: 'Sara',
          lastName: 'Al Haddad',
          marketingAllowed: false,
          phoneNumbers: [{ phoneNumber: '8162161703' }],
        },
      },
      { method: 'POST', path: '/v3/merchants/M1/orders/ORDER1', body: { customers: [{ id: 'NEW1' }] } },
    ])
  })

  it('uses the record the shop already has for that phone, unchanged', async () => {
    const requests = mockClover([{ id: 'OLD1' }])
    void addCustomer(config)(order)
    await Promise.all(background)
    expect(requests.filter((r) => r.method === 'POST')).toEqual([
      { method: 'POST', path: '/v3/merchants/M1/orders/ORDER1', body: { customers: [{ id: 'OLD1' }] } },
    ])
  })

  it('never throws when Clover refuses', async () => {
    mockClover([], 401)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    void addCustomer(config)(order)
    await expect(Promise.all(background)).resolves.toBeDefined()
    expect(log).toHaveBeenCalledOnce()
  })

  it('does nothing for a demo order', () => {
    const requests = mockClover([])
    void addCustomer({ mode: 'preview' })({ ...order, cloverOrderId: 'TEST-1' })
    expect(background).toHaveLength(0)
    expect(requests).toHaveLength(0)
  })
})
