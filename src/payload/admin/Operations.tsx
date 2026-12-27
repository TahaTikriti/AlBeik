import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import type { SiteSetting } from '@/payload-types'
import { readShift } from '@/lib/hours/operations'
import { getCardConfig } from '@/lib/pickup-card/config'
import { ShiftPanel } from './ShiftPanel'
import Link from 'next/link'

export async function Operations({
  payload,
  settings,
}: {
  payload: Payload
  settings: SiteSetting
}) {
  const [state, menu, history, alerts] = await Promise.all([
    readShift(payload),
    payload.find({
      collection: 'menu-items',
      pagination: false,
      depth: 0,
      where: { available: { equals: true } },
      select: { name: true, image: true, price: true, pickupOptions: true, sizes: true },
    }),
    payload.db.drizzle.execute(
      sql`SELECT h.changed_at,h.action,coalesce(nullif(u.name,''),u.email,concat('Former user ',h.actor)) AS staff FROM ab_history h LEFT JOIN users u ON u.id=h.actor ORDER BY h.id DESC LIMIT 40`,
    ),
    payload.count({
      collection: 'web-orders',
      where: {
        status: { equals: 'paid' },
        printStatus: { equals: 'unconfirmed' },
        kitchenAcknowledgedAt: { exists: false },
      },
    }),
  ])
  const issues = menu.docs.flatMap((d) => {
    const reasons = [
      !d.image && 'Photo',
      !(d.price && d.price > 0) && !d.sizes?.length && 'Price',
      !d.pickupOptions?.length && 'Clover link',
    ].filter(Boolean)
    return reasons.length ? [{ id: d.id, name: d.name, reason: reasons.join(', ') }] : []
  })
  const zone = settings.timezone || 'America/Chicago'
  let config = 'Missing credentials'
  try {
    const card = getCardConfig('clover')
    if (card.mode === 'clover')
      config = card.env === 'production' ? 'Live credentials configured' : 'Sandbox only'
  } catch {}
  return (
    <>
      <ShiftPanel
        initialNow={new Date().getTime()}
        {...state}
        prep={settings.prepMinutes ?? 20}
        zone={zone}
      />
      <section className="ab-shift">
        <h2 className="ab-dash__h2">Service checks</h2>
        <Link href="/admin/globals/site-settings">
          Ordering · {settings.onlineOrdering} · Clover · {config}
        </Link>
        <small>Configuration only. Confirm actual payments in Clover.</small>
        <Link href="/admin/web-orders">
          Kitchen · {alerts.totalDocs} paid tickets need confirmation
        </Link>
        <Link href="/admin/analytics">
          Umami ·{' '}
          {process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID ? 'Tracker configured' : 'Missing website ID'} ·{' '}
          {process.env.UMAMI_API_KEY ? 'API configured' : 'Dashboard only'}
        </Link>
        <details>
          <summary>
            Menu · {issues.length} of {menu.totalDocs} dishes need attention
          </summary>
          {issues.map((d) => (
            <p key={d.id}>
              <Link href={'/admin/collections/menu-items/' + d.id}>{d.name}</Link> · {d.reason}
            </p>
          ))}
        </details>
        <details>
          <summary>Recent changes</summary>
          {history.rows.map((r, i) => (
            <p key={i}>
              {new Date(String(r.changed_at)).toLocaleString('en-US', { timeZone: zone })} ·{' '}
              {String(r.staff)} · {String(r.action)}
            </p>
          ))}
        </details>
      </section>
    </>
  )
}
