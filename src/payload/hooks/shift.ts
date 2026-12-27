import { sql } from '@payloadcms/db-postgres'
import type { PayloadRequest } from 'payload'
import { manages } from '../access/roles'
import { readShift } from '@/lib/hours/operations'
import { updateShift } from '@/lib/hours/shift'

export async function changeShift(req: PayloadRequest) {
  if (
    !req.user ||
    !manages(req.user) ||
    req.headers.get('origin') !== new URL(req.url!).origin ||
    !req.headers.get('content-type')?.includes('application/json')
  )
    return Response.json({ error: 'Manager access required.' }, { status: 403 })
  const body = await req.json?.()
  const { shift, revision } = await readShift(req.payload)
  let next
  try {
    next = updateShift(shift, body, new Date())
  } catch {
    return Response.json(
      { error: 'Check the date and times. Close must come after open.' },
      { status: 400 },
    )
  }
  const result = await req.payload.db.drizzle.execute(sql`
 WITH changed AS (UPDATE ab_shift SET value=${JSON.stringify(next)}::jsonb, revision=revision+1 WHERE id=1 AND revision=${revision} AND ${body.revision === revision} RETURNING id)
 INSERT INTO ab_history(actor,action) SELECT ${req.user.id},${'Pickup ' + body.action + ' ' + (body.date ? body.date + ' ' + (body.opens ? body.opens + '–' + body.closes : '') : body.action==='scheduling'?String(body.enabled):body.minutes + ' min')} FROM changed RETURNING id`)
  return result.rows.length
    ? Response.json({ ok: true })
    : Response.json(
        { error: 'Another manager changed pickup. Reload before trying again.' },
        { status: 409 },
      )
}
