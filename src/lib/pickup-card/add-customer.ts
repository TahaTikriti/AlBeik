import { after } from 'next/server'

import type { CardConfig } from './config'
import type { Notify } from './payment'
import { attachCustomer } from './payment-clover'

/** Once an order is paid, adds its customer in Clover after the response is sent. A failure costs only that. */
export function addCustomer(config: CardConfig): Notify {
  return ({ cloverOrderId, pickupName, phone }) => {
    if (config.mode !== 'clover' || !cloverOrderId || !pickupName || !phone) return
    after(() =>
      attachCustomer(config, cloverOrderId, pickupName, phone).catch((error: unknown) =>
        console.error('[pickup] Could not add the customer in Clover', cloverOrderId, error),
      ),
    )
  }
}
