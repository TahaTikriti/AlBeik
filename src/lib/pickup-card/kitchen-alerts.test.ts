import type { Payload, PayloadRequest } from 'payload'
import { afterEach, expect, it, vi } from 'vitest'
import { acknowledgeKitchenAlert, deliverKitchenAlerts } from './kitchen-alerts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('retries staff alerts with the same key and no customer data after a 503', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.stubEnv('PICKUP_ALERT_WEBHOOK_URL', 'https://example.com/staff')
  vi.stubEnv('CLOVER_MERCHANT_ID', 'M1')
  const order = {
    id: 1,
    attemptId: 'M1:A',
    cloverOrderId: 'C1',
    phone: 'private',
    status: 'paid',
    printStatus: 'unconfirmed',
    alertDeliveredAt: null,
  }
  const payload = {
    find: async () => ({ docs: [order] }),
    update: async ({ data }: { data: object }) => Object.assign(order, data),
    create: async () => ({}),
  } as unknown as Payload
  const send = vi
    .fn()
    .mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockResolvedValueOnce(new Response(''))
  vi.stubGlobal('fetch', send)
  await deliverKitchenAlerts(payload)
  expect(order.alertDeliveredAt).toBeNull()
  vi.setSystemTime(Date.now() + 125000)
  await deliverKitchenAlerts(payload)
  expect(order.alertDeliveredAt).toBeTruthy()
  expect(send).toHaveBeenCalledTimes(2)
  for (const [, init] of send.mock.calls) {
    expect(init.headers['Idempotency-Key']).toBe('kitchen-C1')
    expect(JSON.parse(init.body)).toEqual({ event: 'ticket_unconfirmed', orderId: 'C1' })
  }
})

it('requires authenticated explicit confirmation before recording kitchen receipt', async () => {
  const update = vi.fn().mockResolvedValue({ docs: [{ id: 1 }] })
  const req = {
    headers: new Headers(),
    routeParams: { id: '1' },
    payload: { update },
  } as unknown as PayloadRequest
  expect((await acknowledgeKitchenAlert(req)).status).toBe(401)
  const staff = { ...req, user: { id: 1 } } as PayloadRequest
  expect((await acknowledgeKitchenAlert(staff)).status).toBe(403)
  expect(update).not.toHaveBeenCalled()
  staff.headers.set('X-Kitchen-Action', 'confirm-received')
  expect((await acknowledgeKitchenAlert(staff)).status).toBe(200)
  expect(update).toHaveBeenCalledTimes(1)
})
