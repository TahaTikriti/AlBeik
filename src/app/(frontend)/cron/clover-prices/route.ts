import { timingSafeEqual } from 'node:crypto'

import { getPayloadClient } from '@/lib/data'
import { syncPricesFromClover } from '@/lib/pickup-card/clover-prices'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Vercel Cron (vercel.json) calls this daily with `Authorization: Bearer $CRON_SECRET`. */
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
    const result = await syncPricesFromClover(await getPayloadClient())
    return Response.json(result)
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Price sync failed' }, { status: 502 })
  }
}
