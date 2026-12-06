import type { PayloadHandler } from 'payload'

import { getSite } from '@/lib/data'

import { getCardConfig } from './config'
import { readKitchenTicket } from './payment-clover'

/** Staff can look up the kitchen ticket for a paid web order without re-firing it. */
export const checkKitchenTicket: PayloadHandler = async (req) => {
  const respond = (message: string, status = 200) =>
    Response.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } })
  if (!req.user) return respond('Sign in to check tickets.', 401)
  const id = Number(req.routeParams?.id)
  if (!Number.isSafeInteger(id) || id < 1) return respond('Unknown web order.', 404)
  const order = await req.payload.findByID({
    collection: 'web-orders',
    id,
    depth: 0,
    disableErrors: true,
    overrideAccess: false,
    req,
  })
  if (!order) return respond('Unknown web order.', 404)
  if (order.status !== 'paid' || !order.cloverOrderId)
    return respond('A paid Clover order is required.', 409)
  try {
    const config = getCardConfig((await getSite()).pickup.mode)
    if (config.mode !== 'clover' || !order.attemptId.startsWith(config.merchantId + ':'))
      return respond('Open the Clover environment where this order was placed.', 409)
    return respond(await readKitchenTicket(config, order.cloverOrderId))
  } catch {
    return respond('Could not check this ticket. Check the original order in Clover.', 503)
  }
}
