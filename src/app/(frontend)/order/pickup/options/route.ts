import { getSite } from '@/lib/data'
import { currentProducts } from '@/lib/pickup-card/checkout'
import { checkoutStore } from '@/lib/pickup-card/checkout-store'
import { getCardConfig } from '@/lib/pickup-card/config'
import { requestAddress, takeSlot } from '@/lib/pickup-card/limits'
import { CardError, type CardProduct } from '@/lib/pickup-card/types'

/**
 * GET /order/pickup/options → every dish sold online, with Clover prices and
 * choices. The browser loads it once per visit, so Add opens instantly. The
 * shared cache answers every visit at once and refreshes from Clover behind
 * it (a day's stale copy beats a 2-3 s wait on a quiet site); the checkout
 * re-prices the bag live before anyone pays, so a stale price never charges.
 */
export async function GET(request: Request) {
  try {
    const site = await getSite()
    if (!site.pickup.enabled) throw new CardError('Not sold online.', 404)
    const products = await cached(async () => {
      await takeSlot(await checkoutStore(), 'options', requestAddress(request), new Date())
      return currentProducts(getCardConfig(site.pickup.mode))
    })
    return Response.json(
      { products },
      { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=86400' } },
    )
  } catch (error) {
    const status = error instanceof CardError ? error.status : 503
    const message =
      error instanceof CardError ? error.message : 'Ordering is busy right now. Please try again.'
    return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
  }
}

// One server instance's copy, for the moments the shared cache misses.
let memo: { at: number; products: Promise<CardProduct[]> } | null = null

function cached(load: () => Promise<CardProduct[]>) {
  if (memo && Date.now() - memo.at < 60_000) return memo.products
  const products = load()
  memo = { at: Date.now(), products }
  products.catch(() => {
    if (memo?.products === products) memo = null
  })
  return products
}
