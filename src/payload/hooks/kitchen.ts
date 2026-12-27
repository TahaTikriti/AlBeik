import { sql } from '@payloadcms/db-postgres'
import type { PayloadRequest } from 'payload'
import { handlesOrders } from '../access/roles'
import { nextStage } from '@/lib/pickup-card/fulfillment'
export async function advance(req: PayloadRequest) {
  if (
    !req.user ||
    !handlesOrders(req.user) ||
    req.headers.get('origin') !== new URL(req.url!).origin ||
    !req.headers.get('content-type')?.includes('application/json')
  )
    return Response.json({ error: 'Sign in as kitchen staff.' }, { status: 403 })
  const id = Number(req.routeParams?.id)
  const current = (await req.json?.())?.current
  const next = nextStage(current)
  const merchant = process.env.CLOVER_MERCHANT_ID?.trim()
  if (!next || !Number.isSafeInteger(id) || !merchant)
    return Response.json({ error: 'Invalid update.' }, { status: 400 })
  const result = await req.payload.db.drizzle.execute(sql`
 WITH changed AS (
 UPDATE web_orders SET fulfillment=${next},updated_at=now()
 WHERE id=${id} AND status='paid' AND fulfillment=${current}
 AND split_part(attempt_id,':',1)=${merchant}
 AND cleanup_pending IS NOT TRUE
 RETURNING id)
 INSERT INTO ab_history(actor,action) SELECT ${req.user.id},${'Order ' + id + ' · ' + next} FROM changed RETURNING id`)
  return result.rows.length
    ? Response.json({ ok: true })
    : Response.json(
        { error: 'Order changed or unavailable. Refresh and check its status.' },
        { status: 409 },
      )
}
