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
    onlinePickup: true,
    prepMinutes: 25,
  } as unknown as SiteSetting

  it('is enabled only when switched on in the admin and configured on the server', () => {
    expect(toSite(settings, 'https://x.test', true, false).pickup).toEqual({ enabled: true, prepMinutes: 25, alwaysOpen: false })
    expect(toSite(settings, 'https://x.test', false, false).pickup.enabled).toBe(false)
    expect(
      toSite({ ...settings, onlinePickup: false }, 'https://x.test', true, false).pickup.enabled,
    ).toBe(false)
  })

  it('keeps the test copy open whatever the shared admin switch says', () => {
    const off = { ...settings, onlinePickup: false }
    expect(toSite(off, 'https://x.test', true, true).pickup).toEqual({ enabled: true, prepMinutes: 25, alwaysOpen: true })
    expect(toSite(off, 'https://x.test', false, true).pickup.enabled).toBe(false)
  })

  it('defaults prep time to 20 minutes', () => {
    expect(
      toSite({ ...settings, prepMinutes: null } as SiteSetting, 'https://x.test', true).pickup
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
