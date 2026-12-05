// Server-only: the site's dish prices follow the shop's Clover (a daily cron, see vercel.json).
import { revalidatePath } from 'next/cache'
import type { Payload } from 'payload'

import { cloverOptionsFor, normalizeName } from './clover-match'
import { cloverUrls } from './config'

/** A Clover item as the price sync needs it. */
export type ShopItem = {
  id: string
  name: string
  price: number
  /** Sold at a fixed price (not per unit or priced at the register). */
  fixed: boolean
  /** The cheapest choice in the item's "Combo" modifier group, if it has one. */
  comboCents: number | null
}

type Size = { label: string; price: number }
type Dish = {
  name: string
  comboPrice: number | null
  sizes: Size[]
  /** The dish's saved Clover links (what checkout sells); empty when not linked yet. */
  options?: { label: string; cloverItemId: string }[]
}
export type DishPrices = { price: number; comboPrice?: number; sizes?: Size[] }

const dollars = (cents: number) => cents / 100

/** A linked dish's Clover items, first one first; none if that first item left Clover. */
function linkedItems(options: NonNullable<Dish['options']>, byId: Map<string, ShopItem>) {
  const found = options.flatMap(({ label, cloverItemId }) => {
    const item = byId.get(cloverItemId)
    return item ? [{ label, item }] : []
  })
  return found[0]?.item.id === options[0]!.cloverItemId ? found : []
}

/**
 * What the site should show for a dish: the shop's Clover price, its combo
 * (sandwich plus the cheapest Combo choice) and other sizes from their own
 * Clover items. A linked dish is found by its saved Clover item IDs, the same
 * items checkout charges for, so renaming it on the site changes nothing; an
 * unlinked one by name. Null leaves the site's prices alone: Clover lacks the
 * dish (or its saved item) or sells it per unit (Fattoush by the portion).
 */
export function dishPrices(
  dish: Dish,
  items: Map<string, ShopItem>,
  byId: Map<string, ShopItem> = new Map(),
): DishPrices | null {
  const found = dish.options?.length
    ? linkedItems(dish.options, byId)
    : cloverOptionsFor(dish.name, (key) => items.get(key))
  const first = found[0]?.item
  if (!first?.fixed) return null
  const prices: DishPrices = { price: dollars(first.price) }
  if (dish.comboPrice !== null) {
    const combo = found.find(({ label, item }) => normalizeName(label) === 'combo' && item.fixed)
    if (combo) prices.comboPrice = dollars(combo.item.price)
    else if (first.comboCents !== null) prices.comboPrice = dollars(first.price + first.comboCents)
  }
  if (dish.sizes.length)
    prices.sizes = dish.sizes.map((size) => {
      const match = found.slice(1).find((o) => normalizeName(o.label) === normalizeName(size.label))
      return match?.item.fixed ? { label: size.label, price: dollars(match.item.price) } : size
    })
  return prices
}

/** Rebuilds every page, so the menu shows new prices or links. */
export function republishMenu() {
  try {
    revalidatePath('/', 'layout')
  } catch {
    // Outside a Next.js request (a script): the next deploy shows them.
  }
}

export type LiveShopConfig = { platform: string; token: string }

/**
 * Only the live shop sets prices and links: a sandbox's items are test data,
 * and preview and production share one database.
 */
export function liveShopConfig(env: NodeJS.ProcessEnv): LiveShopConfig | null {
  const merchantId = env.CLOVER_MERCHANT_ID?.trim()
  const token = env.CLOVER_API_TOKEN?.trim()
  if (env.CLOVER_ENV?.trim() !== 'production' || !merchantId || !token) return null
  return { platform: cloverUrls('production').platform + encodeURIComponent(merchantId) + '/', token }
}

async function cloverList(config: LiveShopConfig, path: string): Promise<Record<string, unknown>[]> {
  const all: Record<string, unknown>[] = []
  for (let offset = 0; offset < 10_000; offset += 1000) {
    const response = await fetch(config.platform + path + '&limit=1000&offset=' + offset, {
      headers: { authorization: 'Bearer ' + config.token, accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) throw new Error('Clover answered ' + response.status + ' for ' + path.split('?')[0])
    const page = (await response.json()) as { elements?: unknown }
    const elements = Array.isArray(page.elements) ? (page.elements as Record<string, unknown>[]) : []
    all.push(...elements)
    if (elements.length < 1000) break
  }
  return all
}

export type Shop = { byName: Map<string, ShopItem>; byId: Map<string, ShopItem> }

export async function readShop(config: LiveShopConfig): Promise<Shop> {
  const [items, groups] = await Promise.all([
    cloverList(config, 'items?expand=modifierGroups'),
    cloverList(config, 'modifier_groups?expand=modifiers'),
  ])
  const comboGroups = new Map<string, number>()
  for (const group of groups) {
    if (typeof group.id !== 'string' || typeof group.name !== 'string' || normalizeName(group.name) !== 'combo') continue
    const modifiers = (group.modifiers as { elements?: { price?: number; available?: boolean }[] } | undefined)?.elements ?? []
    const prices = modifiers.flatMap((modifier) => {
      const cents = modifier.price ?? 0
      return modifier.available !== false && Number.isSafeInteger(cents) && cents >= 0 ? [cents] : []
    })
    if (prices.length) comboGroups.set(group.id, Math.min(...prices))
  }
  const shop: Shop = { byName: new Map(), byId: new Map() }
  for (const item of items) {
    if (typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.price !== 'number' || item.deleted === true)
      continue
    const groupIds = ((item.modifierGroups as { elements?: { id?: unknown }[] } | undefined)?.elements ?? []).map((g) => g.id)
    const combo = groupIds.find((id): id is string => typeof id === 'string' && comboGroups.has(id))
    const entry: ShopItem = {
      id: item.id,
      name: item.name,
      price: item.price,
      fixed: item.priceType === undefined || item.priceType === 'FIXED',
      comboCents: combo ? comboGroups.get(combo)! : null,
    }
    shop.byName.set(normalizeName(item.name), entry)
    shop.byId.set(item.id, entry)
  }
  return shop
}

export type PriceSyncResult =
  | { skipped: string }
  | { changed: { dish: string; from: DishPrices; to: DishPrices }[]; notOnClover: string[] }

const sameSizes = (a: Size[] | undefined, b: Size[]) =>
  !a || (a.length === b.length && a.every((s, i) => s.label === b[i]!.label && s.price === b[i]!.price))

/** Sets every dish's site prices to the shop's Clover prices; republishes the menu if any changed. */
export async function syncPricesFromClover(payload: Payload, env: NodeJS.ProcessEnv = process.env): Promise<PriceSyncResult> {
  const config = liveShopConfig(env)
  if (!config) return { skipped: 'Prices sync only from the live shop (CLOVER_ENV=production with its merchant ID and API token).' }
  return applyShopPrices(payload, await readShop(config))
}

/** The price step shared by the nightly sync and the admin's Link button. */
export async function applyShopPrices(payload: Payload, shop: Shop) {
  const { docs } = await payload.find({
    collection: 'menu-items',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { name: true, price: true, comboPrice: true, sizes: true, dealPrice: true, pickupOptions: true },
  })
  const changed: { dish: string; from: DishPrices; to: DishPrices }[] = []
  const notOnClover: string[] = []
  for (const doc of docs) {
    const sizes = (doc.sizes ?? []).map((s) => ({ label: s.label, price: s.price }))
    const options = (doc.pickupOptions ?? []).map(({ label, cloverItemId }) => ({ label, cloverItemId }))
    const to = dishPrices({ name: doc.name, comboPrice: doc.comboPrice ?? null, sizes, options }, shop.byName, shop.byId)
    if (!to) {
      notOnClover.push(doc.name)
      continue
    }
    const same =
      to.price === doc.price &&
      (to.comboPrice === undefined || to.comboPrice === doc.comboPrice) &&
      sameSizes(to.sizes, sizes)
    if (same) continue
    // A deal at or above the new price would fail validation.
    const clearDeal = typeof doc.dealPrice === 'number' && doc.dealPrice >= to.price
    await payload.update({
      collection: 'menu-items',
      id: doc.id,
      overrideAccess: true,
      context: { disableRevalidate: true },
      data: { ...to, ...(clearDeal ? { dealPrice: null } : {}) },
    })
    changed.push({
      dish: doc.name,
      from: { price: doc.price ?? 0, ...(doc.comboPrice != null ? { comboPrice: doc.comboPrice } : {}), ...(sizes.length ? { sizes } : {}) },
      to,
    })
  }
  if (changed.length) republishMenu()
  return { changed, notOnClover }
}

/**
 * The live shop's fixed-price items, A to Z, for the admin's Clover item picker
 * (per-unit items can't be sold online); null outside the live shop.
 */
export async function shopItemList(env: NodeJS.ProcessEnv = process.env) {
  const config = liveShopConfig(env)
  if (!config) return null
  const { byId } = await readShop(config)
  return [...byId.values()]
    .filter((item) => item.fixed)
    .map(({ id, name, price }) => ({ id, name, price }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
