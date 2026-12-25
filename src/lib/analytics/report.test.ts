import { afterEach, expect, it, vi } from 'vitest'
import { reportWindow, trafficReport } from './report'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('limits reporting ranges and makes no requests before setup', async () => {
  vi.stubEnv('UMAMI_API_KEY', '')
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  expect(reportWindow('365').duration).toBe(7)
  expect(reportWindow('1', 86400000).startAt).toBe(0)
  expect((await trafficReport(reportWindow('30'))).state).toBe('setup')
  expect(fetch).not.toHaveBeenCalled()
})

it('keeps failures separate from zero values and never includes credentials in a report', async () => {
  vi.stubEnv('UMAMI_API_KEY', 'secret-key')
  vi.stubEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', 'abc')
  const fetch = vi.fn(async (url: string) => {
    if (url.includes('/stats?'))
      return Response.json({ visitors: 12, visits: { value: 15 }, pageviews: 33 })
    if (url.includes('type=device')) return new Response(null, { status: 429 })
    if (url.includes('event-data/values')) return Response.json([{ value: 'burger', total: 4 }])
    return Response.json([{ x: '/menu?detail=private', y: 8 }])
  })
  vi.stubGlobal('fetch', fetch)
  const report = await trafficReport(reportWindow('7'))
  expect(report).toMatchObject({
    stats: { visitors: 12, visits: 15, pageviews: 33 },
    devices: null,
    views: [{ label: 'burger', count: 4 }],
    pages: [{ label: '/menu', count: 8 }],
  })
  expect(JSON.stringify(report)).not.toMatch(/secret-key|private/)
  expect(
    fetch.mock.calls.every(
      ([url]) =>
        url.startsWith('https://api.umami.is/v1/websites/abc/') && !url.includes('secret-key'),
    ),
  ).toBe(true)
})
