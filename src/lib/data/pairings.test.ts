import { describe, expect, it } from 'vitest'

import { pairings } from './pairings'
import type { CategoryVM, MenuItemVM } from './types'

let id = 0
function dish(name: string, extra: Partial<MenuItemVM> = {}): MenuItemVM {
  id++
  const slug = name.toLowerCase().replace(/\W+/g, '-')
  return {
    id,
    slug,
    name,
    href: '/menu/' + slug,
    description: null,
    image: { url: '/x.webp', alt: name, width: 10, height: 10 } as MenuItemVM['image'],
    price: 10,
    comboPrice: null,
    dealPrice: null,
    sizes: [],
    tags: [],
    category: { slug: '', name: '' },
    orderLinks: [],
    pairIds: [],
    pickup: null,
    ...extra,
  }
}

function category(slug: string, items: MenuItemVM[]): CategoryVM {
  return {
    id: ++id,
    slug,
    name: slug,
    description: null,
    image: null,
    items: items.map((item) => ({ ...item, category: { slug, name: slug } })),
  }
}

const veg = { tags: ['vegan'] as MenuItemVM['tags'] }
const menu = [
  category('start-with-the-good-stuff', [
    dish('Mezze Mix Platter', { price: 18.35, ...veg }),
    dish('Hummus', veg),
    dish('Hummus with Chicken Shawarma', { price: 12.35 }),
    dish('Falafel (6 Pieces)', veg),
    dish('Arayes Kafta'),
  ]),
  category('fresh-from-the-garden', [dish('Fattoush', veg)]),
  category('sides-worth-sharing', [dish('Saffron Rice'), dish('Large Fries')]),
  category('pita-pressed-and-stacked', [
    dish('Chicken Shawarma Sandwich', { price: 11.65, comboPrice: 17.24, tags: ['signature'] }),
    dish('Kafta Sandwich', { price: 11.65, comboPrice: 17.24 }),
    dish('Falafel Sandwich', { price: 11.65, comboPrice: 17.24, ...veg }),
    dish('Fries Sandwich', { price: 10.39 }),
  ]),
  category('shawarma-boxes-and-feasts', [dish('Chicken Shawarma Feast (for 4)', { price: 55.89 })]),
  category('from-the-charcoal', [dish('Grill Platter', { price: 25.35, tags: ['signature'] })]),
  category('add-ons', [dish('Extra Pita Bread'), dish('Extra Sauce')]),
  category('drinks', [dish('Lemonade'), dish('Ayran'), dish('Fountain Drink')]),
  category('something-sweet', [dish('Baklava', { tags: ['signature'] }), dish('Rice Pudding')]),
]
const find = (name: string) => menu.flatMap((c) => c.items).find((i) => i.name === name)!
const names = (items: MenuItemVM[]) => items.map((i) => i.name)
const pairs = (name: string, from = menu) => names(pairings(find(name), from))

describe('pairings: what goes with this dish', () => {
  it('a sandwich gets a dip, a salad (its combo has the fries), a drink and a dessert', () => {
    expect(pairs('Kafta Sandwich')).toEqual(['Hummus', 'Fattoush', 'Ayran', 'Baklava'])
  })

  it('never repeats the dish: no chicken shawarma hummus beside a chicken shawarma sandwich', () => {
    expect(pairs('Chicken Shawarma Sandwich')).not.toContain('Hummus with Chicken Shawarma')
    expect(pairs('Falafel Sandwich')).not.toContain('Falafel (6 Pieces)')
    expect(pairs('Fries Sandwich')).not.toContain('Large Fries')
  })

  it('a combo already has a fountain drink and fries: neither is suggested', () => {
    for (const name of ['Chicken Shawarma Sandwich', 'Kafta Sandwich', 'Falafel Sandwich']) {
      expect(pairs(name)).not.toContain('Fountain Drink')
      expect(pairs(name)).not.toContain('Large Fries')
    }
  })

  it('ayran with grilled meat, lemonade with chicken', () => {
    expect(pairs('Grill Platter')).toContain('Ayran')
    expect(pairs('Chicken Shawarma Sandwich')).toContain('Lemonade')
  })

  it('no meat beside a vegan main, and nothing dearer than the dish', () => {
    expect(pairs('Falafel Sandwich')).toEqual(['Hummus', 'Fattoush', 'Lemonade', 'Baklava'])
    expect(pairs('Kafta Sandwich')).not.toContain('Mezze Mix Platter')
  })

  it('a feast to share gets the mezze platter', () => {
    expect(pairs('Chicken Shawarma Feast (for 4)')[0]).toBe('Mezze Mix Platter')
  })

  it('a dip gets bread, something to dip, and a favourite main', () => {
    expect(pairs('Hummus')).toEqual(['Extra Pita Bread', 'Falafel (6 Pieces)', 'Chicken Shawarma Sandwich', 'Lemonade'])
  })

  it('a drink or dessert leads to the favourite mains, from two sections', () => {
    expect(pairs('Lemonade').slice(0, 2)).toEqual(['Chicken Shawarma Sandwich', 'Grill Platter'])
    const [drink, sweet, main] = pairs('Baklava')
    expect([drink, sweet]).toEqual(['Lemonade', 'Rice Pudding'])
    expect(['Chicken Shawarma Sandwich', 'Grill Platter']).toContain(main)
  })

  it('never suggests the dish itself, or a main for a main on a thin menu', () => {
    const small = [menu[0]!, menu[5]!]
    const picked = pairs('Grill Platter', small)
    expect(picked[0]).toBe('Hummus')
    expect(picked).not.toContain('Grill Platter')
    expect(picked.every((name) => menu[0]!.items.some((i) => i.name === name))).toBe(true)
  })

  it('the dishes chosen in the admin come first, then the site fills up', () => {
    const chosen = { ...find('Kafta Sandwich'), pairIds: [find('Saffron Rice').id, find('Rice Pudding').id] }
    const picked = names(pairings(chosen, menu))
    expect(picked.slice(0, 2)).toEqual(['Saffron Rice', 'Rice Pudding'])
    expect(picked).toHaveLength(4)
    expect(new Set(picked).size).toBe(4)
  })

  it('with ordering on, only suggests what can go in the bag', () => {
    const orderable = { options: [{ label: 'Regular', cloverItemId: 'X' }] }
    const online = menu.map((c) => ({
      ...c,
      items: c.items.map((i) => (['Fattoush', 'Hummus'].includes(i.name) ? i : { ...i, pickup: orderable })),
    }))
    const picked = pairs('Kafta Sandwich', online)
    expect(picked).not.toContain('Fattoush')
    expect(picked).not.toContain('Hummus')
    expect(picked).toHaveLength(4)
  })
})
