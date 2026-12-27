
import { getPickupSite } from '@/lib/data'
import { addCustomer } from '@/lib/pickup-card/add-customer'
import { checkoutStore } from '@/lib/pickup-card/checkout-store'
import {
  assertOrderingOpen,
  effectivePrep,
  checkoutResponse,
  clockTime,
  currentQuote,
  displayPhone,
  readCheckoutBody,
  readPayment,
} from '@/lib/pickup-card/checkout'
import { hashIp, takeSlot } from '@/lib/pickup-card/limits'
import { reserveCheckout } from '@/lib/pickup-card/reserve-checkout'
import { submitCardPayment } from '@/lib/pickup-card/payment'
import { CardError } from '@/lib/pickup-card/types'

// A quote, an order, a charge and a print, each with a 10 s Clover timeout: never cut one short.
export const maxDuration = 60

/** Every refusal before Clover is reached says so, so the browser can retry safely. */
function notSubmitted(error: unknown): never {
  if (error instanceof CardError)
    throw new CardError(error.message, error.status, error.code === 'closed' ? 'closed' : 'not_submitted')
  throw error
}

export async function POST(request: Request) {
  return checkoutResponse(async (config) => {
    const body = await readCheckoutBody(request).catch(notSubmitted)
    const input = (() => {
      try {
        return readPayment(body, config, request)
      } catch (error) {
        notSubmitted(error)
      }
    })()
    const site = await getPickupSite()
    const now = new Date()
    // Every order is ASAP: ready the prep time from now, for the kitchen's note.
    const readyAt = new Date(now.getTime() + effectivePrep(site, now) * 60_000)
    const when = clockTime(readyAt, site.timezone)
    const store = await checkoutStore()
    const ipHash = hashIp(input.clientIp, process.env.PAYLOAD_SECRET || 'dev')
    return submitCardPayment(
      config,
      store,
      {
        ...input,
        reserve: config.mode === 'clover'
          ? () => reserveCheckout(store, config.merchantId, input.phone, String(body.quoteId), input.attemptId)
          : undefined,
        note: `Pickup for ${input.pickupName} · ${displayPhone(input.phone)} · ASAP, ready ~${when}`,
        details: { phone: input.phone, email: input.email, readyAt: readyAt.toISOString(), ipHash },
      },
      async () => {
        // Only a new attempt is checked against the clock and the limit; a replay returns its receipt.
        try {
          assertOrderingOpen(site, now)
          await takeSlot(store, 'pay', ipHash, now)
        } catch (error) {
          notSubmitted(error)
        }
        const prepared = await currentQuote(config, body.lines).catch((error: unknown) => {
          if (error instanceof CardError) notSubmitted(error)
          throw new CardError('Your bag could not be checked. Please try again.', 503, 'not_submitted')
        })
        if (prepared.quote.quoteId !== body.quoteId) {
          throw new CardError('Prices changed. Check the new total, then pay.', 409, 'requote')
        }
        return prepared
      },
      addCustomer(config),
    )
  })
}
