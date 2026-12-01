import { describe, expect, it } from 'vitest'

import { matchDishes, pricesFromClover } from './clover-match'

const items = [
  { id: 'TAWOUK0000001', name: 'Chicken Tawouk Sandwich', price: 1165 },
  { id: 'TAWOUK0000002', name: 'Chicken Tawouk Sandwich Combo', price: 1724 },
  { id: 'BURGER0000001', name: 'Albeik smashed burger', price: 1165 },
  { id: 'HUMMUS0000001', name: 'Hummus', price: 699 },
]

describe('matchDishes', () => {
  it('links a sandwich and its combo as two options', () => {
    const result = matchDishes([{ id: 1, name: 'Chicken Tawouk Sandwich', hasLinks: false }], items)
    expect(result.linked).toEqual([
      {
        dishId: 1,
        options: [
          { label: 'Sandwich', cloverItemId: 'TAWOUK0000001', priceCents: 1165 },
          { label: 'Combo', cloverItemId: 'TAWOUK0000002', priceCents: 1724 },
        ],
      },
    ])
  })

  it('ignores case and punctuation', () => {
    const result = matchDishes([{ id: 2, name: 'AlBeik Smashed Burger!', hasLinks: false }], items)
    expect(result.linked[0]?.options).toEqual([
      { label: 'Regular', cloverItemId: 'BURGER0000001', priceCents: 1165 },
    ])
  })

  it('lists dishes it cannot find', () => {
    const result = matchDishes([{ id: 3, name: 'Fattoush', hasLinks: false }], items)
    expect(result).toEqual({ linked: [], unmatched: ['Fattoush'] })
  })

  it('finds dishes the shop named differently on Clover', () => {
    const shop = [
      { id: 'GYRO000000001', name: 'Gyro Sandwich', price: 1165 },
      { id: 'MAALI00000001', name: "Al Beik Ma'ali sandwich", price: 1165 },
    ]
    const result = matchDishes(
      [
        { id: 5, name: 'Gyro', hasLinks: false },
        { id: 6, name: 'Maali Sandwich', hasLinks: false },
      ],
      shop,
    )
    expect(result.unmatched).toEqual([])
    expect(result.linked.map((l) => l.options.map((o) => o.cloverItemId))).toEqual([['GYRO000000001'], ['MAALI00000001']])
  })

  it('offers each Clover item of a dish the shop sells as two, named by size or kind', () => {
    const shop = [
      { id: 'WINGS00000006', name: 'Charboiled Wings (6pcs)', price: 1143 },
      { id: 'WINGS00000012', name: 'Charbroiled Wings (12 pcs)', price: 2141 },
      { id: 'KABAB00000001', name: 'Kabab sandwich', price: 1165 },
      { id: 'ORFALI0000001', name: 'Kabab Orfali sandwich', price: 1165 },
    ]
    const result = matchDishes(
      [
        { id: 7, name: 'Charbroiled Wings (6 Pieces)', hasLinks: false },
        { id: 8, name: 'Kabab or Kabab Orfali Sandwich', hasLinks: false },
      ],
      shop,
    )
    expect(result.linked.map((l) => l.options.map((o) => [o.label, o.cloverItemId]))).toEqual([
      [
        ['6 pieces', 'WINGS00000006'],
        ['12 pieces', 'WINGS00000012'],
      ],
      [
        ['Kabab', 'KABAB00000001'],
        ['Kabab Orfali', 'ORFALI0000001'],
      ],
    ])
  })

  it('leaves dishes that are already linked alone', () => {
    const result = matchDishes([{ id: 4, name: 'Hummus', hasLinks: true }], items)
    expect(result).toEqual({ linked: [], unmatched: [] })
  })
})

describe('pricesFromClover', () => {
  const byId = new Map(items.map((item) => [item.id, item]))

  it('sets the price from the first option and the combo price from the Combo option', () => {
    expect(
      pricesFromClover(
        [
          { label: 'Sandwich', cloverItemId: 'TAWOUK0000001' },
          { label: 'Combo', cloverItemId: 'TAWOUK0000002' },
        ],
        byId,
      ),
    ).toEqual({ price: 11.65, comboPrice: 17.24 })
  })

  it('changes nothing for an option Clover no longer has', () => {
    expect(pricesFromClover([{ label: 'Regular', cloverItemId: 'GONE000000001' }], byId)).toEqual({})
  })
})
