import type { Rank } from './report'

export const steps = ['menu', 'dish', 'bag', 'checkout', 'payment', 'paid'] as const
export type Stage = (typeof steps)[number]
export function funnel(rows: Rank[]) {
  const count = (stage: Stage) => rows.find((r) => r.label === stage)?.count ?? 0
  return steps.map((stage, i) => {
    const before = i ? count(steps[i - 1]!) : 0
    return {
      stage,
      count: count(stage),
      rate: before ? Math.round((count(stage) * 1000) / before) / 10 : null,
    }
  })
}
export function channel(url: string, referrer: string) {
  try {
    const source = new URL(url).searchParams.get('utm_source')?.toLowerCase()
    const hostname = referrer ? new URL(referrer).hostname : ''
    if (source === 'ig' || source === 'instagram' || /(^|\.)instagram\.com$/.test(hostname))
      return 'instagram'
    if (source === 'google' || /(^|\.)google\.com$/.test(hostname)) return 'google'
    if (source === 'tiktok' || /(^|\.)tiktok\.com$/.test(hostname)) return 'tiktok'
    if (source || (hostname && hostname !== new URL(url).hostname)) return 'other'
  } catch {}
  return 'direct'
}
