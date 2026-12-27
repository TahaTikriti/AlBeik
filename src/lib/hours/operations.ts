import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import type { Shift } from './shift'

export async function readShift(payload: Payload) {
  const { rows } = await payload.db.drizzle.execute(
    sql`SELECT value, revision FROM ab_shift WHERE id=1`,
  )
  if (!rows[0]) throw Error('Missing pickup controls')
  return { shift: rows[0].value as Shift, revision: Number(rows[0].revision) }
}

export async function audit(payload: Payload, actor: number, action: string) {
  await payload.db.drizzle.execute(
    sql`INSERT INTO ab_history (actor,action) VALUES (${actor},${action})`,
  )
}
