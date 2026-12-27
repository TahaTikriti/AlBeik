/** Server-side data only. Never include an API key in URLs or returned props. */
export type Rank = { label: string; count: number }
export const windows = [1, 7, 30] as const

export function reportWindow(days: unknown, endAt = Date.now()) {
  const duration = windows.find((n) => String(n) === days) ?? 7
  return { duration, startAt: endAt - duration * 86_400_000, endAt }
}

function metric(input: unknown): number {
  const n = typeof input === 'object' && input && 'value' in input ? input.value : input
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) throw new Error('Invalid Umami metric')
  return n
}

function ranks(input: unknown): Rank[] {
  if (!Array.isArray(input)) throw new Error('Invalid Umami report')
  return input
    .map((row) => ({
      label:
        String(row.x ?? row.value ?? 'Direct')
          .split(/[?#]/)[0]!
          .slice(0, 90) || 'Direct',
      count: metric(row.y ?? row.total),
    }))
    .sort((a, b) => b.count - a.count)
}

export async function trafficReport(
  { startAt, endAt }: ReturnType<typeof reportWindow>,
  liveOnly = false,
) {
  const site = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim()
  const key = process.env.UMAMI_API_KEY?.trim()
  if (!site || !key) return { state: 'setup' as const }
  const root = 'https://api.umami.is/v1/websites/' + encodeURIComponent(site) + '/'
  async function read(path: string, params: Record<string, string> = {}) {
    const query = new URLSearchParams({
      startAt: String(startAt),
      endAt: String(endAt),
      ...(liveOnly ? { tag: 'live' } : {}),
      ...params,
    })
    const result = await fetch(root + path + '?' + query, {
      headers: { Authorization: 'Bearer ' + key },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(6000),
    })
    if (!result.ok) throw new Error('Umami unavailable')
    return result.json()
  }
  const ranked = (type: string) =>
    read('metrics', { type, limit: '50' })
      .then(ranks)
      .catch(() => null)
  const values = (event: string, propertyName: string) =>
    read('event-data/values', { event, propertyName })
      .then(ranks)
      .catch(() => null)
  const [
    stats,
    events,
    sources,
    devices,
    pages,
    views,
    adds,
    placements,
    channels,
    campaigns,
    stages,
    saleSources,
    blocks,
    wallet,
  ] = await Promise.all([
    read('stats')
      .then((data) => ({
        visitors: metric(data.visitors),
        pageviews: metric(data.pageviews),
        visits: metric(data.visits),
      }))
      .catch(() => null),
    ranked('event'),
    ranked('referrer'),
    ranked('device'),
    ranked('path'),
    values('dish_view', 'item'),
    values('add_to_bag', 'item'),
    values('order_click', 'placement'),
    values('order_click', 'platform'),
    ranked('utmSource'),
    values('pickup_funnel', 'stage'),
    values('pickup_paid', 'channel'),
    values('pickup_blocked', 'reason'),
    values('apple_pay_result', 'outcome'),
  ])
  return {
    state: 'connected' as const,
    stats,
    events,
    sources,
    devices,
    pages,
    views,
    adds,
    placements,
    channels,
    campaigns,
    stages,
    saleSources,
    blocks,
    wallet,
  }
}
