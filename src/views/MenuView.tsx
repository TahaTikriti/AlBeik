import Link from 'next/link'

import { CategoryNav } from '@/components/menu/CategoryNav'
import { MenuSection } from '@/components/menu/MenuSection'
import { Emphasis } from '@/components/ui/Emphasis'
import { PunchLine } from '@/components/ui/PunchLine'
import { ui } from '@/components/ui/classes'
import { trackOnClick } from '@/lib/analytics'
import type { LocationVM, MenuPageData } from '@/lib/data/types'
import { copy } from '@/theme/copy'

type Props = MenuPageData & { location: LocationVM | null; showCatering: boolean }

export function MenuView({ categories, location, showCatering }: Props) {
  return (
    <>
      {/* Kept short: regulars come here to order, so the dishes start high on the page. */}
      <div className="grain fade-floor relative">
        <div
          className={`${ui.container} relative z-10 grid gap-1 pt-5 pb-3 md:gap-3 md:pt-14 md:pb-8`}
        >
          <h1 className="text-display-2 md:text-display-1">
            <PunchLine text="The *menu*" />
          </h1>
          {/* Says which menu this is: the everyday one, catering has its own. */}
          <p className="flex flex-wrap items-baseline gap-x-3 text-ink-muted">
            <span className="max-md:hidden">{copy.menu.subline}</span>
            {showCatering ? (
              <Link
                href="/catering"
                className="inline-flex min-h-tap items-center underline underline-offset-4 hover:text-red-text"
              >
                {copy.menu.cateringLink}
              </Link>
            ) : null}
          </p>
        </div>
      </div>
      {categories.length ? (
        <>
          <CategoryNav categories={categories.map(({ slug, name }) => ({ slug, name }))} />
          <div className={`${ui.container} grid gap-14 pt-5 pb-section md:gap-24 md:pt-12`}>
            {categories.map((category, i) => (
              <MenuSection
                key={category.id}
                category={category}
                showCatering={showCatering}
                preloadFirst={i === 0}
              />
            ))}
            {/* After the dishes: the halal answer, and where the big orders go. */}
            <aside className={showCatering ? 'grid gap-4 md:grid-cols-2' : 'grid'}>
              <div className="grid content-start gap-3 rounded-card bg-surface-raised p-6 md:p-8">
                <p className="text-display-3 font-display uppercase">
                  <Emphasis text={copy.menu.halalTitle} />
                </p>
                <p className="max-w-[44ch] text-ink-muted">{copy.menu.halalNote}</p>
                {location?.phone && location.phoneHref ? (
                  <a
                    href={location.phoneHref}
                    className="btn btn-ghost justify-self-start"
                    {...trackOnClick('call_click', { placement: 'menu' })}
                  >
                    {copy.location.call(location.phone)}
                  </a>
                ) : null}
              </div>
              {showCatering ? (
                <div className="grid content-start gap-3 rounded-card bg-surface-raised p-6 md:p-8">
                  <p className="text-display-3 font-display uppercase">{copy.catering.band}</p>
                  <p className="max-w-[44ch] text-ink-muted">{copy.menu.cateringNote}</p>
                  <Link href="/catering" className="btn btn-ghost justify-self-start">
                    {copy.catering.bandLink}
                  </Link>
                </div>
              ) : null}
            </aside>
          </div>
        </>
      ) : (
        <p className={`${ui.container} pb-section font-display text-display-2 uppercase`}>
          {copy.menu.empty}
        </p>
      )}
    </>
  )
}
