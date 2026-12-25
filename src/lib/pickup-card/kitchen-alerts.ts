import type { Payload, PayloadHandler, Where } from 'payload'

import { payloadStore } from './store-payload'

// The order itself is the durable alert. Acknowledging it never calls the printer.
const outstanding: Where = {
  and: [
    { status: { equals: 'paid' } },
    { printStatus: { equals: 'unconfirmed' } },
    { kitchenAcknowledgedAt: { exists: false } },
  ],
}

export const acknowledgeKitchenAlert: PayloadHandler = async (req) => {
  if (!req.user) return Response.json({ error: 'Sign in first.' }, { status: 401 })
  if (req.headers.get('X-Kitchen-Action') !== 'confirm-received')
    return Response.json({ error: 'Confirm receipt first.' }, { status: 403 })
  const id = Number(req.routeParams?.id)
  if (!Number.isSafeInteger(id) || id < 1) return Response.json({}, { status: 400 })
  const result = await req.payload.update({
    collection: 'web-orders',
    overrideAccess: true,
    where: { and: [outstanding, { id: { equals: id } }] },
    data: { kitchenAcknowledgedAt: new Date().toISOString() },
    req,
    depth: 0,
  })
  if (!result.docs.length) return Response.json({ error: 'Refresh this order.' }, { status: 409 })
  return Response.json({ acknowledged: true })
}

/** Optional staff webhook. The receiver deduplicates by Idempotency-Key if an ACK is lost. */
export async function deliverKitchenAlerts(payload: Payload): Promise<void> {
  const url = process.env.PICKUP_ALERT_WEBHOOK_URL?.trim()
  const merchant = process.env.CLOVER_MERCHANT_ID?.trim()
  if (!url || !merchant || !url.startsWith('https://')) return
  const now = Date.now()
  const { docs } = await payload.find({
    collection: 'web-orders',
    overrideAccess: true,
    where: {
      and: [
        outstanding,
        { alertDeliveredAt: { exists: false } },
        { attemptId: { like: merchant + ':' } },
        {
          or: [
            { alertAfter: { exists: false } },
            { alertAfter: { less_than_equal: new Date(now).toISOString() } },
          ],
        },
      ],
    },
    depth: 0,
    sort: 'createdAt',
    limit: 5,
  })
  const store = payloadStore(payload)
  await Promise.all(
    docs.map(async (order) => {
      if (!order.attemptId.startsWith(merchant + ':') || !order.cloverOrderId) return
      try {
        // Only one worker per retry window. A crash releases the slot next window.
        if (!(await store.claim(order.attemptId, 'ticket-alert-' + Math.floor(now / 60000), true)))
          return
        const update = {
          collection: 'web-orders',
          overrideAccess: true,
          id: order.id,
          depth: 0,
        } as const
        const current = await payload.update({
          ...update,
          data: { alertAfter: new Date(now + 120000).toISOString() },
        })
        if (
          current.kitchenAcknowledgedAt ||
          current.alertDeliveredAt ||
          current.printStatus !== 'unconfirmed' ||
          current.status !== 'paid'
        )
          return
        const result = await fetch(url, {
          method: 'POST',
          redirect: 'error',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': 'kitchen-' + order.cloverOrderId,
          },
          body: JSON.stringify({ event: 'ticket_unconfirmed', orderId: order.cloverOrderId }),
          signal: AbortSignal.timeout(5000),
        })
        if (result.ok) {
          await payload.update({ ...update, data: { alertDeliveredAt: new Date().toISOString() } })
        } else console.warn('[pickup] Staff alert will retry', result.status)
      } catch {
        console.warn('[pickup] Staff alert will retry')
      }
    }),
  )
}
