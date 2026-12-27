import { funnel } from '@/lib/analytics/funnel'
import { reportsSales } from '@/lib/pickup-card/config'
import { sql } from '@payloadcms/db-postgres'
import { manages } from '../access/roles'
import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps, Payload } from 'payload'

import { type Rank, reportWindow, trafficReport, windows } from '@/lib/analytics/report'
import './dashboard.scss'
import './analytics.scss'

const count = (n?: number) => (n == null ? '—' : n.toLocaleString('en-US'))
const dollars = (n?: number) =>
  n == null ? '—' : (n / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

async function orders(payload: Payload, range: ReturnType<typeof reportWindow>) {
  const merchant = process.env.CLOVER_MERCHANT_ID?.trim()
  if (!merchant || !reportsSales()) return null
  const { rows } = await payload.db.drizzle.execute(sql`
    SELECT COUNT(*) FILTER (WHERE status='declined') AS declined,
      COUNT(*) FILTER (WHERE status='stopped') AS stopped,
      COUNT(*) FILTER (WHERE status='paid') AS paid,
      COALESCE(SUM(total_cents) FILTER (WHERE status='paid'), 0) AS gross,
      COUNT(*) FILTER (WHERE status='review') AS reviews,
      COUNT(*) FILTER (WHERE status='paid' AND print_status='unconfirmed' AND kitchen_acknowledged_at IS NULL) AS tickets
    FROM web_orders WHERE split_part(attempt_id, ':', 1) = ${merchant}
      AND created_at BETWEEN ${new Date(range.startAt).toISOString()} AND ${new Date(range.endAt).toISOString()}
  `)
  const sold = await payload.db.drizzle.execute(sql`
    SELECT line->>'name' AS dish, SUM((line->>'quantity')::int) AS units
    FROM web_orders CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(lines)='array' THEN lines ELSE '[]'::jsonb END) AS line
    WHERE split_part(attempt_id, ':', 1) = ${merchant} AND status='paid'
      AND created_at BETWEEN ${new Date(range.startAt).toISOString()} AND ${new Date(range.endAt).toISOString()}
    GROUP BY dish ORDER BY units DESC LIMIT 10
  `)
  const r = rows[0]!
  return {
    paid: Number(r.paid),
    declined: Number(r.declined),
    stopped: Number(r.stopped),
    sold: sold.rows.map((row) => ({ label: String(row.dish), count: Number(row.units) })),
    gross: Number(r.gross),
    reviews: Number(r.reviews),
    tickets: Number(r.tickets),
  }
}

function Ranking({ title, rows }: { title: string; rows: Rank[] | null }) {
  return (
    <section className="ab-report__panel">
      <h2>{title}</h2>
      {!rows?.length ? (
        <p>{rows ? 'No activity in this period.' : 'Data unavailable.'}</p>
      ) : (
        <ul>
          {rows.slice(0, 8).map(({ label, count: n }, index) => (
            <li key={index}>
              <span>{label.replaceAll('_', ' ')}</span>
              <strong>{count(n)}</strong>
              <span
                aria-hidden
                className="ab-report__bar"
                style={{ width: (n / Math.max(rows[0]!.count, 1)) * 100 + '%' }}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export async function AnalyticsView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  if (req.user && !manages(req.user)) redirect('/admin')
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Fanalytics')
  const range = reportWindow((await searchParams)?.days)
  const liveOnly = (await searchParams)?.mode !== 'all'
  const [traffic, sales] = await Promise.all([
    trafficReport(range, liveOnly),
    orders(req.payload, range).catch(() => null),
  ])
  const stats = traffic.state === 'connected' ? traffic.stats : null
  const pickups = [
    ['Paid pickups', count(sales?.paid)],
    ['Gross pickup sales', dollars(sales?.gross)],
    ['Average ticket', dollars(sales?.paid ? sales.gross / sales.paid : undefined)],
    ['Declined', count(sales?.declined)],
    ['Stopped before charge', count(sales?.stopped)],
  ]
  // Umami's free plan has no API key: leave its figures out rather than show dashes.
  const cards =
    traffic.state === 'setup'
      ? pickups
      : [
          ['Visitors', count(stats?.visitors)],
          ['Visits', count(stats?.visits)],
          ['Page views', count(stats?.pageviews)],
          ...pickups,
          [
            'Sales per visitor',
            dollars(stats?.visitors && sales ? sales.gross / stats.visitors : undefined),
          ],
        ]
  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user}
      visibleEntities={visibleEntities}
    >
      <Gutter className="ab-dash ab-report">
        <header>
          <Link href="/admin">← Dashboard</Link>
          <h1>Website analytics</h1>
          <nav aria-label="Report period">
            {windows.map((n) => (
              <Link
                prefetch={false}
                key={n}
                aria-current={n === range.duration ? 'page' : undefined}
                href={'/admin/analytics?days=' + n + (liveOnly ? '' : '&mode=all')}
              >
                {n === 1 ? 'Last 24 hours' : 'Last ' + n + ' days'}
              </Link>
            ))}
            <Link
              prefetch={false}
              href={'/admin/analytics?days=' + range.duration + (liveOnly ? '&mode=all' : '')}
            >
              {liveOnly ? 'Show all traffic' : 'Show live checkout traffic only'}
            </Link>
          </nav>
        </header>
        {traffic.state === 'setup' ? (
          <p role="status">
            Visitors, popular dishes and button clicks are in{' '}
            <a href="https://cloud.umami.is" target="_blank" rel="noreferrer">
              Umami
            </a>
            . Showing them here needs a paid Umami plan.
          </p>
        ) : !stats ? (
          <p role="status">
            Umami traffic is unavailable. Check the website ID, API key and service status.
          </p>
        ) : null}
        <dl>
          {cards.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {sales && <Ranking title="Top sellers · units paid" rows={sales.sold} />}
        <section className="ab-report__notice">
          <h2>Pickup orders</h2>
          {sales ? (
            <>
              <p>
                {count(sales.reviews)} payments in review · {count(sales.tickets)} unconfirmed
                kitchen tickets
              </p>
              <p>
                Gross sales include tax and exclude demo orders. Refunds made in Clover are not
                deducted.
              </p>
              <Link href="/admin/web-orders">Review web orders →</Link>
            </>
          ) : (
            <p>Live Clover totals are unavailable for this deployment.</p>
          )}
        </section>
        {traffic.state === 'connected' ? (
          <>
            <div>
              <h2>Website activity</h2>
              <p>
                Umami counts repeat clicks.{' '}
                {liveOnly ? 'Showing events tagged live.' : 'Includes demo and test traffic.'} Sales
                include only verified live orders.
              </p>
            </div>
            {traffic.events && (
              <dl aria-label="Order activity">
                {[
                  ['dish_view', 'Dish views'],
                  ['add_to_bag', 'Added to bag'],
                  ['checkout_started', 'Checkouts started'],
                  ['payment_submitted', 'Payments submitted'],
                  ['payment_declined', 'Declines'],
                  ['payment_review', 'Payment reviews'],
                ].map(([event, label]) => (
                  <div key={event}>
                    <dt>{label}</dt>
                    <dd>{count(traffic.events?.find((row) => row.label === event)?.count ?? 0)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {traffic.stages && (
              <section className="ab-report__panel">
                <h2>Menu to paid pickup</h2>
                <p>
                  Once per browser tab, in sequence. Percentages compare stage counts in this
                  period. Tabs can cross reporting dates. Direct checkouts and blocked trackers may
                  be missing.
                </p>
                <dl>
                  {funnel(traffic.stages).map((row) => (
                    <div key={row.stage}>
                      <dt>{row.stage}</dt>
                      <dd>
                        {row.count} {row.rate !== null ? '· ' + row.rate + '%' : ''}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            <div className="ab-report__grid">
              <Ranking title="Paid confirmations by first source" rows={traffic.saleSources} />
              <Ranking title="Blocked pickup attempts" rows={traffic.blocks} />
              <Ranking title="Apple Pay responses" rows={traffic.wallet} />
              <Ranking
                title="Views without a tracked add"
                rows={
                  traffic.views && traffic.adds
                    ? traffic.views.filter((v) => !traffic.adds?.some((a) => a.label === v.label))
                    : null
                }
              />
              <Ranking title="Actions" rows={traffic.events} />
              <Ranking title="Campaign sources" rows={traffic.campaigns} />
              <Ranking title="Order button locations" rows={traffic.placements} />
              <Ranking title="Dishes viewed" rows={traffic.views} />
              <Ranking title="Dishes added to bag" rows={traffic.adds} />
              <Ranking title="Ordering channels" rows={traffic.channels} />
              <Ranking title="Top pages" rows={traffic.pages} />
              <Ranking title="Referring sites" rows={traffic.sources} />
              <Ranking title="Devices" rows={traffic.devices} />
            </div>
          </>
        ) : null}
      </Gutter>
    </DefaultTemplate>
  )
}
