import { timingSafeEqual } from 'node:crypto'

import { getPayloadClient } from '@/lib/data'
import { liveShopConfig } from '@/lib/pickup-card/clover-prices'
import { syncDishesWithClover } from '@/lib/pickup-card/clover-sync'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * The Worker's morning cron (worker.js, wrangler.jsonc) calls this every morning with `Authorization: Bearer
 * $CRON_SECRET`. It does what the admin's Link button does: links new dishes
 * to Clover by name, drops links to items gone from Clover, and updates prices.
 */
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  const sent = request.headers.get('authorization') ?? ''
  if (!secret) return false
  const expected = Buffer.from('Bearer ' + secret)
  const given = Buffer.from(sent)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

export async function GET(request: Request) {
  if (!authorized(request)) return new Response('Not found', { status: 404 })
  if (!process.env.DATABASE_URL) return Response.json({ skipped: 'No CMS database.' })
  try {
    if (!liveShopConfig(process.env))
      return Response.json({ skipped: 'Dishes sync only from the live shop.' })
    return Response.json(await syncDishesWithClover(await getPayloadClient()))
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Price sync failed' },
      { status: 502 },
    )
  }
}
