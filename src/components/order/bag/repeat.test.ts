import { it, expect } from 'vitest'
import { refreshOrder } from './repeat'
const line = {
  slug: 'pita',
  name: 'Wrap',
  quantity: 1,
  label: 'Regular',
  unitCents: 100,
  modifierIds: ['dip'],
  modifierNames: ['Dip'],
  optionId: 'a',
}
const option = {
  id: 'a',
  label: 'Regular',
  name: 'Wrap',
  available: true,
  priceCents: 450,
  groups: [
    {
      id: 'sides',
      name: 'Sides',
      min: 1,
      max: 1,
      modifiers: [{ name: 'Dip', id: 'dip', priceCents: 50 }],
    },
  ],
}
const products = new Map([
  ['pita', { slug: 'pita', name: 'Wrap', image: null, description: null, options: [option] }],
])
it('reprices repeats and blocks unavailable or obsolete options', () => {
  expect(refreshOrder([line], products).current[0]?.unitCents).toBe(500)
  expect(refreshOrder([{ ...line, modifierIds: ['old'] }], products).removed).toEqual(['Wrap'])
  expect(refreshOrder([line], new Map()).removed).toEqual(['Wrap'])
})
