import { requireSlot } from '@/lib/pickup-card/fulfillment'
import { getPickupSite } from '@/lib/data'
import { requestAddress, takeSlot } from '@/lib/pickup-card/limits'
import { checkoutStore } from '@/lib/pickup-card/checkout-store'
import {
  effectivePrep,
  checkoutResponse,
  currentQuote,
  pickupPlan,
  readCheckoutBody,
} from '@/lib/pickup-card/checkout'

/**
 * The bag's Clover price and tax, and when it would be ready. `fresh` (sent
 * after Pay found a change) reads the dishes from Clover again first.
 */
export async function POST(request: Request) {
  return checkoutResponse(async (config) => {
    const body = await readCheckoutBody(request)
    const site = await getPickupSite()
    const now = new Date()
    const plan = body.scheduledAt
      ? { readyAt: requireSlot(site, now, body.scheduledAt) }
      : pickupPlan(site, now)
    await takeSlot(await checkoutStore(), 'quote', requestAddress(request), now)
    const { quote } = await currentQuote(config, body.lines, { recent: body.fresh !== true })
    return { ...quote, prepMinutes: effectivePrep(site, now), readyAt: plan.readyAt.toISOString() }
  })
}
