import { expect, it, vi } from 'vitest'
import { channel, funnel } from './funnel'
import { stage } from './index'
it('does not invent a conversion rate with no prior stage', () => {
  expect(funnel([])[2]?.rate).toBeNull()
  expect(
    funnel([
      { label: 'menu', count: 10 },
      { label: 'dish', count: 6 },
    ])[1]?.rate,
  ).toBe(60)
})
it('only sends coarse traffic sources', () => {
  expect(channel('https://albeik.us/?utm_source=ig', '')).toBe('instagram')
  expect(channel('https://albeik.us', 'https://www.google.com/search?q=private')).toBe('google')
  expect(channel('https://albeik.us/?utm_source=unknown', '')).toBe('other')
})
it('counts ordered steps once per tab and omits identifiers', () => {
  const data = new Map([['albeik.funnel.channel', 'direct']])
  const send = vi.fn()
  vi.stubGlobal('window', { umami: { track: send } })
  vi.stubEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', 'site')
  vi.stubGlobal('sessionStorage', { getItem: data.get.bind(data), setItem: data.set.bind(data) })
  stage('bag')
  stage('menu')
  stage('menu')
  stage('dish')
  expect(send.mock.calls).toEqual([
    ['pickup_funnel', { stage: 'menu' }],
    ['pickup_funnel', { stage: 'dish' }],
  ])
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})
