import { it, expect } from 'vitest'
import type { CategoryVM } from '@/lib/data/types'
import { filterMenu } from './menuFilter'
const menu = [
  {
    name: 'Wraps',
    items: [
      { slug: 'roll', name: 'Chicken Shawarma', tags: ['spicy'] },
      { slug: 'pita', name: 'Falafel', tags: ['vegan'] },
    ],
  },
] as CategoryVM[]
it('accepts spelling variants and combines query and favorites', () => {
  expect(filterMenu(menu, 'shawerma', 'favorites', ['roll'])[0]?.items).toHaveLength(1)
  expect(filterMenu(menu, 'shawerma', 'favorites', [])).toHaveLength(0)
  expect(filterMenu(menu, '', 'vegetarian', [])[0]?.items[0]?.name).toBe('Falafel')
})
