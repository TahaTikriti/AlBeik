import { describe, expect, it } from 'vitest'

import { dishPrices, type ShopItem } from './clover-prices'

const shop = (items: (Partial<ShopItem> & { name: string; price: number })[]) =>
  new Map(items.map((i) => [i.name.toLowerCase(), { fixed: true, comboCents: null, ...i }]))

const dish = (name: string, extra: { comboPrice?: number; sizes?: { label: string; price: number }[] } = {}) => ({
  name,
  comboPrice: extra.comboPrice ?? null,
  sizes: extra.sizes ?? [],
})

describe('dishPrices: the site shows what the shop charges', () => {
  it('takes the price from the Clover item, spelled the shop\'s way', () => {
    expect(dishPrices(dish('Ayran'), shop([{ name: 'yogurt ayran', price: 430 }]))).toEqual({ price: 4.3 })
  })

  it('prices the combo as the sandwich plus the cheapest Combo choice on Clover', () => {
    const items = shop([{ name: 'albeik smashed burger', price: 1165, comboCents: 559 }])
    expect(dishPrices(dish('AlBeik Smashed Burger', { comboPrice: 16.69 }), items)).toEqual({ price: 11.65, comboPrice: 17.24 })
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
})
