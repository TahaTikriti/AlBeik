import Link from 'next/link'
import { ViewTransition } from 'react'

import { DISH_PAGE_IMAGE_SIZES } from '@/components/menu/dishImage'
import { Price } from '@/components/menu/MenuPrice'
import { Pairings } from '@/components/menu/Pairings'
import { ScrollTopOnArrival } from '@/components/menu/ScrollTopOnArrival'
import { DishOrderButton } from '@/components/order/DishOrderButton'
import { StickyOrderBar } from '@/components/shell/StickyOrderBar'
import { Img } from '@/components/ui/Img'
import { ui } from '@/components/ui/classes'
import { DishView } from '@/lib/analytics/UmamiScript'
import type { ItemPageData } from '@/lib/data/types'
import { baseLabel } from '@/lib/pickup-card/clover-match'
import { formatPrice } from '@/lib/text'
import { copy } from '@/theme/copy'
import { Leaf, Smoke, Steam } from '@/theme/motifs'

/**
 * Like the brand's dish posts: the name, then the dish lit in the dark.
 * Desktop puts the dish beside the name and details.
 */
export function ItemView({ item, pairs }: ItemPageData) {
  // Without a photo the page is one column: no empty half beside the name.
  const two = item.image ? 'md:col-start-2' : ''
  return (
    <>
      <ScrollTopOnArrival />
      <DishView item={item.slug} category={item.category.slug} />
      <article className="grain relative overflow-hidden">
        <Smoke />
        <div
          className={`${ui.container} grid gap-6 pt-4 pb-section md:gap-x-14 md:pt-10 ${item.image ? 'md:grid-cols-2 md:grid-rows-[auto_auto_1fr]' : ''}`}
        >
          <p className={item.image ? 'md:col-span-2' : ''}>
            <Link
              href={`/menu#${item.category.slug}`}
              aria-label={copy.item.backTo(item.category.name)}
              className="label inline-flex min-h-tap items-center gap-2 text-ink-muted hover:text-white"
            >
              ← {item.category.name}
            </Link>
          </p>

          {/* Name, then the price straight under it: on a phone both are on the first screen. */}
          <div className={`grid gap-3 md:self-end ${two}`}>
            {/* The menu card's photo and name morph into these (see MenuItemCard). */}
            <ViewTransition name={`dish-name-${item.slug}`} share="dish-name" default="none">
              <h1 className="text-display-1 normal-case md:text-[clamp(3rem,1.5rem+3.4vw,5.5rem)]">
                {item.name}
              </h1>
            </ViewTransition>
            {item.price !== null && (item.comboPrice !== null || item.sizes.length) ? (
              <dl className="flex flex-wrap gap-x-8 gap-y-2">
                <div className="grid">
                  <dt className="label text-ink-muted">
                    {item.comboPrice !== null ? baseLabel(item.name, true) : copy.menu.regular}
                  </dt>
                  <dd className="font-display text-display-2">
                    <Price price={item.price} dealPrice={item.dealPrice} />
                  </dd>
                </div>
                {item.comboPrice !== null ? (
                  <div className="grid">
                    <dt className="label text-ink-muted">{copy.menu.combo}</dt>
                    <dd className="font-display text-display-2">{formatPrice(item.comboPrice)}</dd>
                  </div>
                ) : null}
                {item.sizes.map((size, i) => (
                  <div key={i} className="grid">
                    <dt className="label text-ink-muted">{size.label}</dt>
                    <dd className="font-display text-display-2">{formatPrice(size.price)}</dd>
                  </div>
                ))}
              </dl>
            ) : item.price !== null ? (
              <p className="font-display text-display-2">
                <Price price={item.price} dealPrice={item.dealPrice} />
              </p>
            ) : null}
          </div>

          {item.image ? (
            <div className="relative w-full md:col-start-1 md:row-span-2 md:row-start-2 md:self-center">
              <ViewTransition name={`dish-${item.slug}`} share="dish-photo" default="none">
                <Img
                  image={item.image}
                  sizes={DISH_PAGE_IMAGE_SIZES}
                  preload
                  className="aspect-[4/3] w-full rounded-card object-cover shadow-raised md:aspect-square"
                />
              </ViewTransition>
              <Steam />
            </div>
          ) : null}

          <div className={`grid content-start gap-5 ${two}`}>
            {item.allergenNote && <p>Allergens · {item.allergenNote}</p>}
            {item.description ? (
              <p className="max-w-[40ch] text-xl leading-snug">{item.description}</p>
            ) : null}
            {item.tags.length ? (
              <ul className="flex flex-wrap gap-2">
                {item.tags.map((tag) => {
                  // Vegan and Vegetarian are green with a leaf, as on the menu boards.
                  const plant = tag === 'vegan' || tag === 'vegetarian'
                  return (
                    <li
                      key={tag}
                      className={`${ui.tag} ${plant ? 'gap-1.5 text-green' : 'text-red-text'}`}
                    >
                      {plant ? <Leaf className="size-[1.3em]" /> : null}
                      {copy.item.tags[tag]}
                    </li>
                  )
                })}
              </ul>
            ) : null}
            {item.comboPrice !== null ? (
              <p className="text-small text-ink-muted">{copy.menu.comboNote}</p>
            ) : null}
            <DishOrderButton
              item={item}
              placement="item"
              label={item.pickup ? copy.bag.add : copy.order.now}
              className="btn btn-red min-h-16 w-full text-[1.6rem] md:w-auto md:justify-self-start md:px-10"
            />
          </div>
        </div>
      </article>
      <Pairings items={pairs} />
      {/* Outside the article: .grain isolates stacking, which would let the footer paint over it. */}
      {item.orderLinks.length || item.pickup ? <StickyOrderBar links={item.orderLinks} item={item} /> : null}
    </>
  )
}
