import type { PayloadHandler } from 'payload'

import { getCardConfig, type CloverConfig } from './config'
import { assertUnpaidOrder, assertNoCharge } from './payment-clover'
import type { CheckoutStore } from './store'
import { payloadStore } from './store-payload'

/** Only a staff-reviewed, definitively unpaid attempt can be released. */
export async function confirmUnpaid(
  store: CheckoutStore,
  config: CloverConfig,
  id: string,
  admin: number,
) {
  if (!id.startsWith(config.merchantId + ':') || !(await store.read(id, 'needs-review')))
    return false
  const order = await store.read<string>(id, 'order')
  if (await store.read(id, 'pay-started')) {
    if (!order) return false
    // Both the POS and e-commerce APIs must agree. A missing record, missing
    // amount, pending authorization or unreadable response leaves the hold.
    await assertUnpaidOrder(config, order)
    await assertNoCharge(config, order)
  } else {
    // A lost create response has no charge request. Fence a late submission.
    await store.claim(id, 'pay-started', false)
    if ((await store.read(id, 'pay-started')) !== false) return false
  }
  if (await store.read(id, 'paid')) return false
  await store.claim(id, 'staff-confirmed-unpaid', { admin, at: new Date().toISOString() })
  await store.claim(id, 'stopped', {
    message: 'The restaurant confirmed no payment was taken. You can try again.',
    status: 409,
  })
  await store.summarize(id, {
    status: 'stopped',
    printStatus: 'not-requested',
    ...(order ? { cloverOrderId: order, cleanupPending: true } : {}),
  })
  return true
}

export const resolveUnpaid: PayloadHandler = async (req) => {
  const respond = (message: string, status: number) => Response.json({ message }, { status })
  if (!req.user) return respond('Sign in first.', 401)
  if (req.headers.get('X-Review-Action') !== 'confirm-unpaid')
    return respond('Confirm in Clover first.', 403)
  const id = Number(req.routeParams?.id)
  if (!Number.isSafeInteger(id) || id < 1) return respond('Invalid order.', 400)
  const order = await req.payload.findByID({
    collection: 'web-orders',
    id,
    depth: 0,
    overrideAccess: false,
    disableErrors: true,
    req,
  })
  if (order?.status !== 'review') return respond('Refresh this order.', 409)
  try {
    const config = getCardConfig('clover')
    if (
      config.mode === 'clover' &&
      (await confirmUnpaid(payloadStore(req.payload), config, order.attemptId, req.user.id))
    )
      return respond('Confirmed unpaid. The customer can check again and retry.', 200)
  } catch {
    return respond('Payment is still uncertain. Keep this order on hold and check Clover.', 503)
  }
  return respond('Unable to release this payment. Check the original Clover account.', 409)
}
