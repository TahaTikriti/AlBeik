import type { Payload } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { dishPrices, shopItemList, type ShopItem, syncPricesFromClover } from './clover-prices'

type Item = Partial<ShopItem> & { name: string; price: number; id?: string }
const full = (i: Item): ShopItem => ({ id: i.id ?? i.name.toUpperCase(), fixed: true, comboCents: null, ...i })
const shop = (items: Item[]) => new Map(items.map((i) => [i.name.toLowerCase(), full(i)]))
const byId = (items: Item[]) => new Map(items.map((i) => [full(i).id, full(i)]))

type Option = { label: string; cloverItemId: string }
const dish = (
  name: string,
  extra: { comboPrice?: number; sizes?: { label: string; price: number }[]; options?: Option[] } = {},
) => ({
  name,
  comboPrice: extra.comboPrice ?? null,
  sizes: extra.sizes ?? [],
  options: extra.options ?? [],
})

afterEach(() => vi.unstubAllGlobals())

describe('dishPrices: the site shows what the shop charges', () => {
  it('takes the price from the Clover item, spelled the shop\'s way', () => {
    expect(dishPrices(dish('Ayran'), shop([{ name: 'yogurt ayran', price: 430 }]))).toEqual({ price: 4.3 })
  })

  it('prices the combo as the sandwich plus the cheapest Combo choice on Clover', () => {
    const items = shop([{ name: 'albeik smashed burger', price: 1165, comboCents: 559 }])
    expect(dishPrices(dish('AlBeik Smashed Burger', { comboPrice: 16.69 }), items)).toEqual({ price: 11.65, comboPrice: 17.24 })
  })

  it('syncs a separately linked combo at its full Clover price after a website rename', () => {
    const items = [{ id: 'WRAP', name: 'Wrap', price: 900 }, { id: 'MEAL', name: 'Wrap Combo', price: 1499 }]
    const linked = dish('Tawouk', { comboPrice: 12, options: [
      { label: 'Sandwich', cloverItemId: 'WRAP' }, { label: 'Combo', cloverItemId: 'MEAL' },
    ] })
    expect(dishPrices(linked, shop(items), byId(items))).toEqual({ price: 9, comboPrice: 14.99 })
  })

  it('prices other sizes from their own Clover items', () => {
    const items = shop([
      { name: 'charboiled wings 6pcs', price: 1143 },
      { name: 'charbroiled wings 12 pcs', price: 2199 },
    ])
    expect(dishPrices(dish('Charbroiled Wings (6 Pieces)', { sizes: [{ label: '12 pieces', price: 21.41 }] }), items)).toEqual({
      price: 11.43,
      sizes: [{ label: '12 pieces', price: 21.99 }],
    })
  })

  it('leaves a dish alone when Clover lacks it or sells it per unit', () => {
    expect(dishPrices(dish('Gyro'), shop([]))).toBeNull()
    expect(dishPrices(dish('Fattoush'), shop([{ name: 'fattoush', price: 1019, fixed: false }]))).toBeNull()
  })

  it('prices a renamed linked dish and its sizes from the saved Clover item IDs', () => {
    const items = [
      { id: 'WINGS6PCS0001', name: 'Charboiled Wings (6pcs)', price: 1199 },
      { id: 'WINGS12PCS001', name: 'Charbroiled Wings (12 pcs)', price: 2299 },
    ]
    const renamed = dish('Grilled Wings', {
      sizes: [{ label: '12 pieces', price: 21.99 }],
      options: [
        { label: '6 pieces', cloverItemId: 'WINGS6PCS0001' },
        { label: '12 pieces', cloverItemId: 'WINGS12PCS001' },
      ],
    })
    expect(dishPrices(renamed, shop(items), byId(items))).toEqual({
      price: 11.99,
      sizes: [{ label: '12 pieces', price: 22.99 }],
    })
  })

  it('trusts the saved item ID over an item that only shares the name', () => {
    const items = [
      { id: 'FALAFELSAND01', name: 'Falafel Sandwich', price: 999 },
      { id: 'FALAFELWRAP01', name: 'Falafel Wrap', price: 1099 },
    ]
    const linked = dish('Falafel Sandwich', { options: [{ label: 'Sandwich', cloverItemId: 'FALAFELWRAP01' }] })
    expect(dishPrices(linked, shop(items), byId(items))).toEqual({ price: 10.99 })
    // A saved item that left Clover is reported, not swapped for a name match.
    const gone = dish('Falafel Sandwich', { options: [{ label: 'Sandwich', cloverItemId: 'DELETED000001' }] })
    expect(dishPrices(gone, shop(items), byId(items))).toBeNull()
  })
})

describe('syncPricesFromClover', () => {
  it('updates a dish renamed on the website through its saved Clover item ID', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('/items?'))
          return Response.json({
            elements: [
              {
                id: 'TAWOUKSAND001',
                name: 'Chicken Tawouk Sandwich',
                price: 1349,
                modifierGroups: { elements: [{ id: 'COMBOGROUP001' }] },
              },
            ],
          })
        if (url.includes('/modifier_groups?'))
          return Response.json({
            elements: [{ id: 'COMBOGROUP001', name: 'Combo', modifiers: { elements: [{ price: 50, available: false }, { price: 559 }, { price: 699 }] } }],
          })
        throw new Error('Unexpected Clover request ' + url)
      }),
    )
    const update = vi.fn(async () => ({}))
    const payload = {
      find: async () => ({
        docs: [
          {
            id: 7,
            name: 'The Tawouk Classic',
            price: 12.99,
            comboPrice: 18.58,
            sizes: [],
            dealPrice: null,
            pickupOptions: [{ label: 'Sandwich', cloverItemId: 'TAWOUKSAND001' }],
          },
        ],
      }),
      update,
    } as unknown as Payload
    const env = { CLOVER_ENV: 'production', CLOVER_MERCHANT_ID: 'M1', CLOVER_API_TOKEN: 'token' } as unknown as NodeJS.ProcessEnv

    const result = await syncPricesFromClover(payload, env)

    expect(result).toMatchObject({ notOnClover: [] })
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ id: 7, data: { price: 13.49, comboPrice: 19.08 } }))
  })
})

describe('shopItemList: the admin\'s Clover item picker', () => {
  it('lists the live shop\'s fixed-price items by name, with their prices', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        Response.json({
          elements: url.includes('/items?')
            ? [
                { id: 'TAWOUKSAND001', name: 'Chicken Tawouk Sandwich', price: 1349 },
                { id: 'AYRAN00000001', name: 'Yogurt Ayran', price: 430 },
                { id: 'GONE000000001', name: 'Old dish', price: 100, deleted: true },
                { id: 'FATTOUSHLIVE1', name: 'Fattoush', price: 1019, priceType: 'PER_UNIT' },
              ]
            : [],
        }),
      ),
    )
    const env = { CLOVER_ENV: 'production', CLOVER_MERCHANT_ID: 'M1', CLOVER_API_TOKEN: 'token' } as unknown as NodeJS.ProcessEnv
    expect(await shopItemList(env)).toEqual([
      { id: 'TAWOUKSAND001', name: 'Chicken Tawouk Sandwich', price: 1349 },
      { id: 'AYRAN00000001', name: 'Yogurt Ayran', price: 430 },
    ])
  })

  it('offers nothing outside the live shop, so a test copy never saves sandbox IDs', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const sandbox = { CLOVER_ENV: 'sandbox', CLOVER_MERCHANT_ID: 'M1', CLOVER_API_TOKEN: 'token' } as unknown as NodeJS.ProcessEnv
    expect(await shopItemList(sandbox)).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
})
