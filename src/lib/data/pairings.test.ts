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

const menu = [
  category('start-with-the-good-stuff', [dish('Mezze Mix Platter'), dish('Hummus', { tags: ['signature'] })]),
  category('fresh-from-the-garden', [dish('Fattoush')]),
  category('sides-worth-sharing', [dish('Saffron Rice'), dish('Large Fries')]),
  category('pita-pressed-and-stacked', [
    dish('Charbroiled Chicken Sandwich', { comboPrice: 17.24, tags: ['signature'] }),
    dish('Falafel Sandwich', { comboPrice: 17.24 }),
  ]),
  category('from-the-charcoal', [dish('Grill Platter', { tags: ['signature'] }), dish('Lamb Chops Platter')]),
  category('add-ons', [dish('Extra Sauce')]),
  category('drinks', [dish('Lemonade'), dish('Fountain Drink')]),
  category('something-sweet', [dish('Rice Pudding'), dish('Baklava', { tags: ['signature'] })]),
]
const find = (name: string) => menu.flatMap((c) => c.items).find((i) => i.name === name)!
const names = (items: MenuItemVM[]) => items.map((i) => i.name)

describe('pairings: what to order next, from the dish page', () => {
  it('a platter gets a starter, a side, a drink and a dessert, favourites first', () => {
    expect(names(pairings(find('Grill Platter'), menu))).toEqual(['Hummus', 'Saffron Rice', 'Lemonade', 'Baklava'])
  })

  it('a sandwich with a combo skips the side (the combo has fries) and offers a salad', () => {
    expect(names(pairings(find('Falafel Sandwich'), menu))).toEqual(['Hummus', 'Fattoush', 'Lemonade', 'Baklava'])
  })

  it('a starter, side, drink or dessert leads to the favourite mains', () => {
    expect(names(pairings(find('Hummus'), menu))).toEqual(['Charbroiled Chicken Sandwich', 'Grill Platter', 'Lemonade', 'Baklava'])
    expect(names(pairings(find('Baklava'), menu))).toEqual(['Charbroiled Chicken Sandwich', 'Grill Platter', 'Hummus', 'Lemonade'])
  })

  it('never suggests the dish itself, and skips a section the menu lacks', () => {
    const small = [menu[0]!, menu[4]!]
    expect(names(pairings(small[1]!.items[0]!, small))).toEqual(['Hummus'])
  })

  it('prefers dishes that can be added to the bag when ordering is on', () => {
    const orderable = { options: [{ label: 'Regular', cloverItemId: 'X' }] }
    const withPickup = menu.map((c) =>
      c.slug === 'drinks' ? { ...c, items: c.items.map((i) => (i.name === 'Fountain Drink' ? { ...i, pickup: orderable } : i)) } : c,
    )
    expect(names(pairings(find('Grill Platter'), withPickup))).toContain('Fountain Drink')
  })
})
