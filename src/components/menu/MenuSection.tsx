import type { CategoryVM } from '@/lib/data/types'
import { copy } from '@/theme/copy'

import { MenuItemCard } from './MenuItemCard'
import { MenuItemRow } from './MenuItemRow'

export function MenuSection({
  category,
  showCatering,
  preloadFirst = false,
}: {
  category: CategoryVM
  showCatering: boolean
  preloadFirst?: boolean
}) {
  const description = showCatering
    ? category.description
    : category.description?.replace(/\s*Feeding a bigger group\? That[’']s the catering menu\./i, '')
  const headingId = `${category.slug}-heading`
  // A category without a single photo reads as a menu board, not empty cards.
  const withPhotos = category.items.some((item) => item.image)
  return (
    <section id={category.slug} data-anchor aria-labelledby={headingId} className="grid gap-5 md:gap-8">
      <div className="grid gap-3">
        {/* Wraps the count under a long name rather than pushing past the screen. */}
        <header className="draw-rule flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-red pb-3">
          <h2 id={headingId} className="min-w-0 text-display-2 wrap-break-word">
            {category.name}
          </h2>
          <span className="label text-ink-muted">{copy.menu.count(category.items.length)}</span>
        </header>
        {description ? (
          <p className="max-w-[60ch] text-small text-ink-muted md:text-base">{description}</p>
        ) : null}
      </div>
      {withPhotos ? (
        // Equal rows in the grid (sm up): every card in it is the same size. A phone
        // list is one column, so each card keeps its own height there.
        <ul className="grid gap-3 sm:auto-rows-fr sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {category.items.map((item, i) => (
            <li key={item.id} className="min-w-0">
              <MenuItemCard item={item} placement="menu" preloadImage={preloadFirst && i === 0} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="-mt-5 grid md:grid-cols-2 md:gap-x-10">
          {category.items.map((item) => (
            <li key={item.id} className="min-w-0">
              <MenuItemRow item={item} placement="menu" />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
