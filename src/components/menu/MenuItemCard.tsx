import { type ReactNode, ViewTransition } from 'react'

import type { Placement } from '@/lib/analytics'
import type { MenuItemVM, MenuTag } from '@/lib/data/types'
import { copy } from '@/theme/copy'
import { Leaf, Mustache } from '@/theme/motifs'

import { DishOrderButton } from '../order/DishOrderButton'
import { Img } from '../ui/Img'
import { dishPreloadAttrs } from './dishImage'
import { Favorite } from './Favorite'
import { DishLink } from './DishLink'
import { MenuPrice } from './MenuPrice'

type Props = {
  item: MenuItemVM
  placement: Placement
  headingLevel?: 'h2' | 'h3'
  /** Preload the photo: set on the first card above the fold (LCP). */
  preloadImage?: boolean
  /** Morph into the dish page. Off for "Goes well with", or its cards would fly in from the menu. */
  morph?: boolean
}

/** The shared-element morph to the dish page, or nothing. */
function Morph({ on, name, share, children }: { on: boolean; name: string; share: string; children: ReactNode }) {
  return on ? (
    <ViewTransition name={name} share={share} default="none">
      {children}
    </ViewTransition>
  ) : (
    children
  )
}

/** One tag rides on the photo as a sticker; the item page lists them all. */
const BADGE_ORDER: MenuTag[] = ['signature', 'popular', 'new', 'spicy', 'vegan', 'vegetarian']

/**
 * A menu card: the dish photo (a thumbnail on phones, full-bleed on top from
 * sm up), the name in title case as in the brand guidelines, order button.
 * The description is clamped to two lines and the button row is pinned to
 * the bottom, so every card in a list is the same size (the list sets equal
 * rows). The whole card opens the dish; the order button sits above that link.
 */
export function MenuItemCard({
  item,
  placement,
  headingLevel: Heading = 'h3',
  preloadImage = false,
  morph = true,
}: Props) {
  const tag = BADGE_ORDER.find((t) => item.tags.includes(t))
  const deal = item.dealPrice !== null
  const badge = deal ? copy.menu.deal : tag ? copy.item.tags[tag] : null
  // Vegan and Vegetarian are green with a leaf, as on the menu boards.
  const plant = !deal && (tag === 'vegan' || tag === 'vegetarian')
  return (
    <article
      {...dishPreloadAttrs(item.image)}
      className="group relative isolate grid h-full grid-cols-[clamp(4.75rem,23vw,6rem)_1fr] items-center gap-x-3.5 overflow-clip rounded-card bg-charcoal p-3 pe-4 transition-[scale] duration-(--duration-fast) active:scale-[0.985] sm:grid-cols-1 sm:grid-rows-[auto_1fr_auto] sm:items-stretch sm:gap-y-4 sm:p-0 sm:pb-5"
    >
      {/* Photo and name morph into the dish page (see ItemView). */}
      <Morph on={morph} name={`dish-${item.slug}`} share="dish-photo">
        <div className="relative overflow-clip rounded-control sm:rounded-none">
          {item.image ? (
            <Img
              image={item.image}
              sizes="(min-width: 1024px) 24rem, (min-width: 640px) 46vw, 25vw"
              preload={preloadImage}
              className="settle aspect-square w-full object-cover transition-transform duration-(--duration-slow) ease-out group-hover:scale-105 sm:aspect-[4/3]"
            />
          ) : (
            // No photo yet: the brand's mustache holds the dish's place.
            <span className="grid aspect-square w-full place-items-center bg-black text-red sm:aspect-[4/3]">
              <Mustache className="h-auto w-1/2" />
            </span>
          )}
          {badge ? (
            <span
              className={`label absolute bottom-1.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-white px-2 py-1 text-[0.6rem] whitespace-nowrap shadow-raised sm:top-3 sm:bottom-auto sm:left-3 sm:translate-x-0 ${plant ? 'text-green-deep' : 'text-black'}`}
            >
              {plant ? <Leaf className="size-[1.2em]" /> : '★'} {badge}
            </span>
          ) : null}
        </div>
      </Morph>
      {/* Phones: text on top, button pinned below. From sm up the card's own rows take over. */}
      <div className="grid h-full grid-rows-[1fr_auto] gap-2.5 sm:contents">
        <div className="grid content-start gap-1 sm:gap-1.5 sm:px-5">
          {/* Never clamped: a menu must show the whole name. Phones get the delivery-app size. */}
          <Morph on={morph} name={`dish-name-${item.slug}`} share="dish-name">
            <Heading className="text-[1.2rem] leading-[1.1] normal-case sm:text-[1.65rem] sm:leading-[1.05]">
              <DishLink
                item={{ slug: item.slug, name: item.name, href: item.href, image: item.image, description: item.description, orderable: item.pickup !== null }}
                placement={placement}
                className="after:absolute after:inset-0 after:rounded-card group-hover:text-red-text"
              >
                {item.name}
              </DishLink>
            </Heading>
          </Morph>
          <Favorite slug={item.slug} name={item.name} linked={!!item.pickup} />
          {item.description ? (
            <p className="line-clamp-2 text-[0.875rem] leading-[1.4] text-ink-muted sm:text-small">
              {item.description}
            </p>
          ) : null}
        </div>
        <div className="flex items-center justify-end gap-3 sm:justify-start sm:px-5">
          <MenuPrice item={item} className="me-auto" />
          <DishOrderButton
            item={item}
            placement={placement}
            className="btn btn-red relative z-10 min-h-11 px-4 text-[1rem] shadow-none sm:px-6 sm:text-[1.15rem]"
          />
        </div>
      </div>
    </article>
  )
}
