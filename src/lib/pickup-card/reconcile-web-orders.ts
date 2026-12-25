import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { addCustomer } from './add-customer'
import { getCardConfig } from './config'
import { reconcileStoredPayment } from './payment'
import { staleAttempts } from './reconcile'
import { payloadStore } from './store-payload'

/**
 * The sandbox and production can share a database. Only lease this merchant's
 * work. A single statement lets admin polling and the scheduled job cooperate.
 * The lease expires after a crash. Older failures go behind untouched orders.
 */
export async function leaseOrders(payload: Payload, merchant: string) {
  const result = await payload.db.drizzle.execute(sql`
    WITH due AS (
      SELECT id FROM web_orders
      WHERE split_part(attempt_id, ':', 1) = ${merchant}
        AND (status IN ('pending','review') OR cleanup_pending IS TRUE)
        AND created_at <= now() - interval '30 seconds'
        AND (recovery_after IS NULL OR recovery_after <= now())
      ORDER BY recovery_after NULLS FIRST, created_at, id
      LIMIT 5 FOR UPDATE SKIP LOCKED
    )
    UPDATE web_orders w SET recovery_after = now() +
      CASE WHEN w.status = 'review' THEN interval '15 minutes'
           WHEN w.cleanup_pending THEN interval '5 minutes'
           ELSE interval '60 seconds' END
    FROM due WHERE w.id = due.id
    RETURNING w.attempt_id, w.created_at, w.status, w.cleanup_pending
  `)
  return staleAttempts(
    result.rows.map((row) => ({
      attemptId: String(row.attempt_id),
      createdAt: new Date(String(row.created_at)).toISOString(),
      status: String(row.status),
      cleanupPending: row.cleanup_pending === true,
    })),
    new Date(),
    0,
    5,
    merchant + ':',
  )
}

export async function reconcileWebOrders(payload: Payload): Promise<number> {
  // Disabling new sales must not strand a payment already sent to Clover.
  if (!process.env.CLOVER_MERCHANT_ID?.trim()) return 0
  const config = getCardConfig('clover')
  if (config.mode !== 'clover') return 0
  const ids = await leaseOrders(payload, config.merchantId)
  const store = payloadStore(payload)
  const checked = await Promise.all(
    ids.map(async (id) => {
      try {
        return Boolean(await reconcileStoredPayment(config, store, id, addCustomer(config)))
      } catch (error) {
        if ((error as { code?: string })?.code === 'not_submitted') return true
        console.error('[pickup] Recovery failed. Will retry after lease expiry.')
        return false
      }
    }),
  )
  return checked.filter(Boolean).length
}
