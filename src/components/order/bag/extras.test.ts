import { describe, expect, it } from 'vitest'

import type { CardProduct } from '@/lib/pickup-card/types'

import type { BagLine } from './bag'
import { suggestExtras } from './extras'

const product = (slug: string, section: string, required = false): CardProduct => ({
  slug,
  name: slug.replace(/-/g, ' '),
  description: null,
  image: null,
  section,
  options: [
    {
      id: slug.toUpperCase(),
      label: 'Regular',
      name: slug,
      priceCents: 500,
      available: true,
      groups: required ? [{ id: 'g', name: 'Side', min: 1, max: 1, modifiers: [] }] : [],
    },
  ],
})
const products = new Map(
  [
    product('kafta-sandwich', 'pita-pressed-and-stacked', true),
    product('saffron-rice', 'sides-worth-sharing'),
    product('small-fries', 'sides-worth-sharing'),
    product('lemonade', 'drinks'),
    product('fountain-drink', 'drinks'),
    product('baklava', 'something-sweet'),
    product('build-a-box', 'something-sweet', true),
  ].map((p) => [p.slug, p]),
)
const line = (slug: string, label = 'Regular', modifierNames: string[] = []): BagLine => ({
  optionId: slug.toUpperCase(),
  modifierIds: [],
  modifierNames,
  quantity: 1,
  slug,
  name: slug,
  label,
  unitCents: 500,
})
const slugs = (lines: BagLine[]) => suggestExtras(lines, products).map((e) => e.product.slug)

describe('bag extras: a drink, a side, a dessert', () => {
  it('offers one of each the bag lacks, fries first among sides', () => {
    expect(slugs([line('kafta-sandwich')])).toEqual(['lemonade', 'small-fries', 'baklava'])
  })
  it('skips what the bag already has, and fills up with seconds', () => {
    expect(slugs([line('kafta-sandwich'), line('lemonade')])).toEqual(['small-fries', 'baklava', 'saffron-rice'])
  })
  it('a combo already has fries and a fountain drink', () => {
    expect(slugs([line('kafta-sandwich', 'Combo')])).toEqual(['lemonade', 'saffron-rice', 'baklava'])
    expect(slugs([line('kafta-sandwich', 'Sandwich', ['Small Fries+ Fountain drink'])])).not.toContain('fountain-drink')
  })
  it('only one-tap dishes: nothing with a required choice', () => {
    expect(slugs([line('kafta-sandwich'), line('baklava')])).not.toContain('build-a-box')
  })
  it('nothing for an empty bag or one with only drinks', () => {
    expect(slugs([])).toEqual([])
    expect(slugs([line('lemonade')])).toEqual([])
  })
})
