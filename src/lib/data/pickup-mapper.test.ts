import { describe, expect, it } from 'vitest'

import type { MenuItem, SiteSetting } from '@/payload-types'

import { MATCH_BY_NAME } from '@/lib/pickup-card/types'

import { toMenuItem, toSite } from './mappers'

const doc = {
  id: 7,
  name: 'Chicken Tawouk Sandwich',
  slug: 'chicken-tawouk-sandwich',
  category: { id: 1, name: 'Sandwiches', slug: 'sandwiches' },
  price: 11.65,
  comboPrice: 17.24,
  dealPrice: 9.99,
  pickupOptions: [
    { label: 'Sandwich', cloverItemId: 'ABCDEFGHJKMN1' },
    { label: 'Combo', cloverItemId: 'ABCDEFGHJKMN2' },
  ],
} as unknown as MenuItem
const store = {}

describe('dish view model with online pickup', () => {
  it('has no pickup options while online pickup is off', () => {
    expect(toMenuItem(doc, { store, showPrices: true, pickup: false })?.pickup).toBeNull()
  })

  it('carries the Clover options when online pickup is on', () => {
    expect(toMenuItem(doc, { store, showPrices: true, pickup: true })?.pickup).toEqual({
      options: [
        { label: 'Sandwich', cloverItemId: 'ABCDEFGHJKMN1' },
        { label: 'Combo', cloverItemId: 'ABCDEFGHJKMN2' },
      ],
    })
  })

  it('shows the real price on linked dishes even with prices off, and no deal', () => {
    const item = toMenuItem(doc, { store, showPrices: false, pickup: true })
    expect(item).toMatchObject({ price: 11.65, comboPrice: 17.24, dealPrice: null })
  })

  it('leaves unlinked dishes as before', () => {
    const unlinked = { ...doc, pickupOptions: [] } as unknown as MenuItem
    expect(toMenuItem(unlinked, { store, showPrices: false, pickup: true })).toMatchObject({
      price: null,
      dealPrice: null,
      pickup: null,
    })
    expect(toMenuItem(unlinked, { store, showPrices: true, pickup: true })?.dealPrice).toBe(9.99)
  })
})

describe('dish view model in preview mode', () => {
  const unlinked = { ...doc, pickupOptions: [] } as unknown as MenuItem
  const ctx = { store, showPrices: false, pickup: true, demo: true }

  it('gives an unlinked dish stable demo options, with its combo', () => {
    const first = toMenuItem(unlinked, ctx)?.pickup
    expect(first?.options.map((o) => o.label)).toEqual(['Sandwich', 'Combo'])
    for (const option of first!.options) expect(option.cloverItemId).toMatch(/^DEMO[A-Z0-9]{9}$/)
    expect(new Set(first!.options.map((o) => o.cloverItemId)).size).toBe(2)
    expect(toMenuItem(unlinked, ctx)?.pickup).toEqual(first)
  })

  it('exposes the advertised combo on a linked burger only in demo mode', () => {
    const burger = { ...doc, name: 'Smashed Burger', slug: 'smashed-burger',
      pickupOptions: [{ label: 'Regular', cloverItemId: 'BURGER' }] }
    expect(toMenuItem(burger, ctx)?.pickup?.options).toEqual([
      { label: 'Burger', cloverItemId: 'BURGER' },
      { label: 'Combo', cloverItemId: expect.stringMatching(/^DEMO/) },
    ])
    expect(toMenuItem(burger, { ...ctx, demo: false })?.pickup?.options).toEqual(burger.pickupOptions)
    expect(toMenuItem(doc, ctx)?.pickup?.options).toHaveLength(2)
  })

  it('offers a dish without a combo in its sizes', () => {
    const sized = { ...unlinked, comboPrice: null, sizes: [{ label: 'Family', price: 30 }] } as unknown as MenuItem
    expect(toMenuItem(sized, ctx)?.pickup?.options.map((o) => o.label)).toEqual(['Regular', 'Family'])
  })

  it('keeps real links, and gives nothing when online pickup is off', () => {
    expect(toMenuItem(doc, ctx)?.pickup?.options[0]?.cloverItemId).toBe('ABCDEFGHJKMN1')
    expect(toMenuItem(unlinked, { ...ctx, pickup: false })?.pickup).toBeNull()
  })
})

describe('site view model with online pickup', () => {
  const settings = {
    siteName: 'AlBeik',
    onlineOrdering: 'live',
    prepMinutes: 25,
  } as unknown as SiteSetting
  const real = { CLOVER_ENV: 'production', CLOVER_MERCHANT_ID: 'M1' } as unknown as NodeJS.ProcessEnv
  const sandbox = { CLOVER_ENV: 'sandbox', CLOVER_MERCHANT_ID: 'M1' } as unknown as NodeJS.ProcessEnv
  const ordering = (value: string, env = real) =>
    toSite({ ...settings, onlineOrdering: value } as unknown as SiteSetting, 'https://x.test', env).pickup

  it('sells the way the admin says: on, demo or off', () => {
    expect(ordering('live')).toEqual({ enabled: true, mode: 'clover', prepMinutes: 25, alwaysOpen: false })
    expect(ordering('demo')).toMatchObject({ enabled: true, mode: 'preview' })
    expect(ordering('off')).toMatchObject({ enabled: false, mode: null })
  })

  it('keeps demo ordering open at any hour: nothing is charged', () => {
    expect(ordering('demo').alwaysOpen).toBe(true)
  })

  it('keeps the test copy open whatever the shared admin says', () => {
    expect(ordering('off', sandbox)).toEqual({ enabled: true, mode: 'clover', prepMinutes: 25, alwaysOpen: true })
  })

  it('follows hours and the admin on a staging copy', () => {
    const staging = { ...sandbox, PICKUP_STAGING: '1' }
    expect(ordering('live', staging)).toEqual({ enabled: true, mode: 'clover', prepMinutes: 25, alwaysOpen: false })
    expect(ordering('off', staging)).toMatchObject({ enabled: false, mode: null })
  })

  it('defaults prep time to 20 minutes', () => {
    expect(
      toSite({ ...settings, prepMinutes: null } as SiteSetting, 'https://x.test', real).pickup
        .prepMinutes,
    ).toBe(20)
  })
})

describe('dish view model on a Clover sandbox deployment', () => {
  const unlinked = { ...doc, pickupOptions: [] } as unknown as MenuItem
  const ctx = { store, showPrices: true, pickup: true, byName: true }

  it('matches every dish by name: saved links are the live shop\'s IDs, unknown to the sandbox', () => {
    const byName = { options: [{ label: 'Regular', cloverItemId: MATCH_BY_NAME }] }
    expect(toMenuItem(unlinked, ctx)?.pickup).toEqual(byName)
    expect(toMenuItem(doc, ctx)?.pickup).toEqual(byName)
    expect(toMenuItem(unlinked, { ...ctx, pickup: false })?.pickup).toBeNull()
  })
})
