import { getSite } from '@/lib/data'
import { sharedProducts } from '@/lib/pickup-card/checkout'
import { getCardConfig } from '@/lib/pickup-card/config'
import { CardError } from '@/lib/pickup-card/types'

/**
 * GET /order/pickup/options → every dish sold online, with Clover prices and
 * choices. The browser loads it once per visit, so Add opens instantly. One
 * shared copy, at most a minute old, answers every visit, so Clover is asked
 * about once a minute however busy the site is; the checkout re-prices the
 * bag live before anyone pays, so a stale price never charges.
 */
export async function GET() {
  try {
    const site = await getSite()
    if (!site.pickup.enabled) throw new CardError('Not sold online.', 404)
    const products = await sharedProducts(getCardConfig(site.pickup.mode))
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
