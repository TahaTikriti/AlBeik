import type { MenuItemVM } from '@/lib/data/types'
import { copy } from '@/theme/copy'

import { ui } from '../ui/classes'
import { MenuItemCard } from './MenuItemCard'

/**
 * "Goes well with", under the dish: a starter, side, drink and dessert (or
 * the favourite mains), each with its own Add, so the next thing is one tap
 * away instead of back on the menu. The same cards as the menu.
 */
export function Pairings({ items }: { items: MenuItemVM[] }) {
  if (!items.length) return null
  return (
    <section aria-labelledby="pairings-heading" className={`${ui.container} grid gap-5 pb-section`}>
      <h2 id="pairings-heading" className="font-display text-[1.75rem] uppercase tracking-[0.03em] md:text-[2.25rem]">
        {copy.item.pairings}
      </h2>
      <ul className="grid gap-3 sm:auto-rows-fr sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
        {items.map((item) => (
          <li key={item.id}>
            <MenuItemCard item={item} placement="item-pairing" morph={false} />
          </li>
        ))}
      </ul>
    </section>
  )
}
