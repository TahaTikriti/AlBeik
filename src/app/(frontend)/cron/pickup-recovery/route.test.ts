import { afterEach, expect, it, vi } from 'vitest'

import { getPayloadClient } from '@/lib/data'
import { deliverKitchenAlerts } from '@/lib/pickup-card/kitchen-alerts'
import { reconcileWebOrders } from '@/lib/pickup-card/reconcile-web-orders'
import { POST } from './route'

vi.mock('@/lib/data', () => ({ getPayloadClient: vi.fn(async () => ({})) }))
vi.mock('@/lib/pickup-card/kitchen-alerts', () => ({ deliverKitchenAlerts: vi.fn() }))
vi.mock('@/lib/pickup-card/reconcile-web-orders', () => ({ reconcileWebOrders: vi.fn() }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

function recover(authorization = 'Bearer test-secret') {
  return POST(
    new Request('https://example.test/cron/pickup-recovery', {
      method: 'POST',
      headers: { authorization },
    }),
  )
}

it('fails closed before touching orders if the secret is missing or incorrect', async () => {
  vi.stubEnv('CRON_SECRET', undefined)
  expect((await recover('Bearer undefined')).status).toBe(404)
  vi.stubEnv('CRON_SECRET', 'test-secret')
  expect((await recover('Bearer fake-secret')).status).toBe(404)
  expect((await recover('')).status).toBe(404)
  expect(getPayloadClient).not.toHaveBeenCalled()
  expect(deliverKitchenAlerts).not.toHaveBeenCalled()
  expect(reconcileWebOrders).not.toHaveBeenCalled()
})

it('runs recovery and staff alerts without either browser open', async () => {
  vi.stubEnv('CRON_SECRET', 'test-secret')
  vi.mocked(reconcileWebOrders).mockResolvedValueOnce(3)
  const response = await recover()
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ checked: 3 })
  expect(deliverKitchenAlerts).toHaveBeenCalledTimes(1)
  expect(reconcileWebOrders).toHaveBeenCalledTimes(1)
})

it.each(['orders', 'alerts'])('still runs the other job if %s fail', async (failed) => {
  vi.stubEnv('CRON_SECRET', 'test-secret')
  const job = failed === 'orders' ? reconcileWebOrders : deliverKitchenAlerts
  vi.mocked(job).mockRejectedValueOnce(new Error('internal details'))
  const response = await recover()
  expect(response.status).toBe(503)
  expect(await response.text()).not.toContain('internal details')
  expect(deliverKitchenAlerts).toHaveBeenCalledTimes(1)
  expect(reconcileWebOrders).toHaveBeenCalledTimes(1)
})
