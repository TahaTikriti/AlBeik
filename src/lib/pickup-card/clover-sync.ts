// Server-only: "Link dishes to Clover and update prices" in Site settings → Ordering.
import type { Payload } from 'payload'

import { matchDishes } from './clover-match'
import { applyShopPrices, liveShopConfig, readShop, republishMenu } from './clover-prices'
import { CardError } from './types'

export type CloverSyncResult = { linked: number; pricesUpdated: number; unmatched: string[] }

/**
 * Links every dish without a live link to its Clover items by name (a dish
 * whose saved item left Clover counts as unlinked), then sets prices exactly
 * as the nightly sync does. Live shop only: preview and production share one
 * database, and a sandbox finds its own items by name at order time.
 */
export async function syncDishesWithClover(
  payload: Payload,
  env: NodeJS.ProcessEnv = process.env,
): Promise<CloverSyncResult> {
  const config = liveShopConfig(env)
  if (!config)
    throw new CardError('Dishes are linked from the live website only, where it is connected to the shop\'s Clover.', 400)
  const shop = await readShop(config)
  const { docs } = await payload.find({
    collection: 'menu-items',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { name: true, pickupOptions: true },
  })
  const { linked, unmatched } = matchDishes(
    docs.map((doc) => ({
      id: doc.id,
      name: doc.name,
      hasLinks: shop.byId.has(doc.pickupOptions?.[0]?.cloverItemId ?? ''),
    })),
    [...shop.byId.values()],
  )
  for (const { dishId, options } of linked) {
    await payload.update({
      collection: 'menu-items',
      id: dishId,
      overrideAccess: true,
      context: { disableRevalidate: true },
      data: { pickupOptions: options.map(({ label, cloverItemId }) => ({ label, cloverItemId })) },
    })
  }
  const prices = await applyShopPrices(payload, shop)
  if (linked.length && !prices.changed.length) republishMenu()
  return { linked: linked.length, pricesUpdated: prices.changed.length, unmatched }
}
