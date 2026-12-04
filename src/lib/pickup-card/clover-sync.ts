// Server-only: "Link dishes to Clover and update prices" in Site settings → Ordering.
import type { Payload } from 'payload'

import { matchDishes } from './clover-match'
import { applyShopPrices, liveShopConfig, readShop, republishMenu } from './clover-prices'
import { CardError } from './types'

export type CloverSyncResult = { linked: number; pricesUpdated: number; unmatched: string[] }

/**
 * Links every dish without a live link to its fixed-price Clover items by name
 * (a link to an item gone from Clover or sold per unit is removed), then sets
 * prices exactly as the nightly sync does. Live shop only: preview and production share one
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
  // Only fixed-price items can be sold online and priced by the sync; per-unit ones (Fattoush by the portion) can't.
  const sellable = [...shop.byId.values()].filter((item) => item.fixed)
  const sellableIds = new Set(sellable.map((item) => item.id))
  const liveLink = (doc: (typeof docs)[number]) => sellableIds.has(doc.pickupOptions?.[0]?.cloverItemId ?? '')
  const { linked, unmatched } = matchDishes(
    docs.map((doc) => ({ id: doc.id, name: doc.name, hasLinks: liveLink(doc) })),
    sellable,
  )
  const relinked = new Map(linked.map(({ dishId, options }) => [dishId, options]))
  let linksChanged = 0
  for (const doc of docs) {
    const options = relinked.get(doc.id)
    // A link to an item gone from Clover, or sold per unit, is removed: the dish's prices become editable again.
    if (!options && (liveLink(doc) || !doc.pickupOptions?.length)) continue
    await payload.update({
      collection: 'menu-items',
      id: doc.id,
      overrideAccess: true,
      context: { disableRevalidate: true },
      data: { pickupOptions: (options ?? []).map(({ label, cloverItemId }) => ({ label, cloverItemId })) },
    })
    linksChanged++
  }
  const prices = await applyShopPrices(payload, shop)
  if (linksChanged && !prices.changed.length) republishMenu()
  return { linked: linked.length, pricesUpdated: prices.changed.length, unmatched }
}
