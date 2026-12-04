import type { Payload } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { syncDishesWithClover } from './clover-sync'

type Doc = {
  id: number
  name: string
  price: number
  comboPrice: number | null
  sizes: { label: string; price: number }[]
  dealPrice: number | null
  pickupOptions: { label: string; cloverItemId: string }[]
}

const live = { CLOVER_ENV: 'production', CLOVER_MERCHANT_ID: 'M1', CLOVER_API_TOKEN: 'token' } as unknown as NodeJS.ProcessEnv

/** Clover's item list: a burger with its Combo group, and falafel. */
function mockShop() {
  const fetch = vi.fn(async (url: string) => {
    if (url.includes('/items?'))
      return Response.json({
        elements: [
          { id: 'BURGERLIVE001', name: 'AlBeik Smashed Burger', price: 1165, modifierGroups: { elements: [{ id: 'COMBOGROUP001' }] } },
          { id: 'FALAFELLIVE01', name: 'Falafel Sandwich', price: 999 },
          { id: 'FATTOUSHLIVE1', name: 'Fattoush', price: 1019, priceType: 'PER_UNIT' },
          { id: 'TABOULELIVE01', name: 'Taboule', price: 899, priceType: 'PER_UNIT' },
        ],
      })
    if (url.includes('/modifier_groups?'))
      return Response.json({ elements: [{ id: 'COMBOGROUP001', name: 'Combo', modifiers: { elements: [{ price: 559 }] } }] })
    throw new Error('Unexpected Clover request ' + url)
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

/** Just enough of Payload: find and update on menu-items, with updates kept. */
function fakePayload(docs: Doc[]) {
  const updates: { id: number; data: Partial<Doc> }[] = []
  const payload = {
    find: async () => ({ docs: docs.map((doc) => structuredClone(doc)) }),
    update: async ({ id, data }: { id: number; data: Partial<Doc> }) => {
      updates.push({ id, data })
      Object.assign(docs.find((doc) => doc.id === id)!, data)
      return {}
    },
  } as unknown as Payload
  return { payload, updates, docs }
}

const dish = (id: number, name: string, extra: Partial<Doc> = {}): Doc => ({
  id,
  name,
  price: 1,
  comboPrice: null,
  sizes: [],
  dealPrice: null,
  pickupOptions: [],
  ...extra,
})

afterEach(() => vi.unstubAllGlobals())

describe('Link dishes to Clover', () => {
  it('links only against the live shop, so the shared database never gets sandbox IDs', async () => {
    const fetch = mockShop()
    const { payload, updates } = fakePayload([dish(1, 'Falafel Sandwich')])
    const sandbox = { ...live, CLOVER_ENV: 'sandbox' } as unknown as NodeJS.ProcessEnv
    await expect(syncDishesWithClover(payload, sandbox)).rejects.toMatchObject({ status: 400 })
    expect(fetch).not.toHaveBeenCalled()
    expect(updates).toEqual([])
  })

  it('links new dishes, replaces links to items gone from Clover, and keeps live links', async () => {
    mockShop()
    const { payload, docs } = fakePayload([
      dish(1, 'Falafel Sandwich'),
      dish(2, 'AlBeik Smashed Burger', { comboPrice: 16.69, pickupOptions: [{ label: 'Burger', cloverItemId: 'SANDBOXBURGER' }] }),
      dish(3, 'Renamed Falafel', { pickupOptions: [{ label: 'Sandwich', cloverItemId: 'FALAFELLIVE01' }] }),
      dish(4, 'Gyro'),
    ])

    const result = await syncDishesWithClover(payload, live)

    expect(docs[0]!.pickupOptions).toEqual([{ label: 'Regular', cloverItemId: 'FALAFELLIVE01' }])
    expect(docs[1]!.pickupOptions).toEqual([{ label: 'Regular', cloverItemId: 'BURGERLIVE001' }])
    expect(docs[2]!.pickupOptions).toEqual([{ label: 'Sandwich', cloverItemId: 'FALAFELLIVE01' }])
    expect(result).toEqual({ linked: 2, pricesUpdated: 3, unmatched: ['Gyro'] })
  })

  it('prices dishes the way the nightly sync does, combo from the Combo group included', async () => {
    mockShop()
    const { payload, docs } = fakePayload([dish(2, 'AlBeik Smashed Burger', { comboPrice: 16.69 })])
    await syncDishesWithClover(payload, live)
    expect(docs[0]).toMatchObject({ price: 11.65, comboPrice: 17.24 })
  })

  it('leaves dishes Clover sells per unit unlinked, so their prices stay editable', async () => {
    mockShop()
    const { payload, docs } = fakePayload([
      dish(5, 'Fattoush', { price: 10.19 }),
      dish(6, 'Tabbouleh', { price: 8.99, pickupOptions: [{ label: 'Regular', cloverItemId: 'TABOULELIVE01' }] }),
    ])

    const result = await syncDishesWithClover(payload, live)

    expect(docs.map((d) => d.pickupOptions)).toEqual([[], []])
    expect(result).toEqual({ linked: 0, pricesUpdated: 0, unmatched: ['Fattoush', 'Tabbouleh'] })
  })
})
