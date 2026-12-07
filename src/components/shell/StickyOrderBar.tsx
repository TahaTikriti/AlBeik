import { trackOnClick } from '@/lib/analytics'
import type { MenuItemVM, OrderLink } from '@/lib/data/types'
import { formatPrice } from '@/lib/text'
import { copy } from '@/theme/copy'
import { Mustache } from '@/theme/motifs'

import { Price } from '../menu/MenuPrice'
import { BagChip } from '../order/bag/BagBar'
import { DishOrderButton } from '../order/DishOrderButton'
import { OrderButton } from '../order/OrderButton'

type Props = {
  links: OrderLink[]
  /** On an item page: the dish. Its bar replaces the site-wide one (see brand.css). */
  item?:
    | (Pick<MenuItemVM, 'slug' | 'name'> &
        Partial<Pick<MenuItemVM, 'pickup' | 'price' | 'dealPrice' | 'comboPrice'>>)
    | null
}

/**
 * Thumb-reachable order CTAs on phones (desktop has them in the header):
 * delivery and pickup site-wide; on a dish page the dish, its price and its
 * button, plus the bag once it has something in it. Clears the home indicator.
 */
export function StickyOrderBar({ links, item = null }: Props) {
  return (
    <div
      data-order-bar={item ? 'item' : 'site'}
      // Stays above the page during page changes, and morphs between the
      // site-wide and the dish bar (brand.css). Only one is ever rendered.
      style={{ viewTransitionName: 'order-bar' }}
      className="fixed inset-x-0 bottom-0 z-(--z-sticky) px-3 pb-[calc(0.6rem+var(--safe-bottom))] md:hidden"
    >
      <div className="flex items-center gap-3 rounded-card border border-white/10 bg-black/92 p-2 ps-4 shadow-raised">
        {item ? (
          <>
            {/* The bag, once it has something in it; the mustache until then. */}
            <BagChip>
              <Mustache className="h-3 w-auto shrink-0 text-red" />
            </BagChip>
            <span className="grid min-w-0 flex-1">
              <span className="truncate font-display text-lg leading-tight">{item.name}</span>
              {item.price != null ? (
                <span className="truncate font-display text-[0.95rem] leading-tight tracking-[0.02em] text-ink-muted">
                  <span className="text-white">
                    <Price price={item.price} dealPrice={item.dealPrice} />
                  </span>
                  {item.comboPrice != null ? ` · ${copy.menu.comboPrice(formatPrice(item.comboPrice))}` : ''}
                </span>
              ) : (
                <span className="label text-[0.62rem] tracking-[0.1em] text-ink-muted">
                  {copy.order.stickyKicker}
                </span>
              )}
            </span>
            <DishOrderButton
              item={{ ...item, orderLinks: links, pickup: item.pickup ?? null }}
              placement="sticky"
              label={item.pickup ? copy.bag.add : copy.order.cta}
              className="btn btn-red ms-auto min-h-12 shrink-0 px-6"
            />
          </>
        ) : (
          <>
          <Mustache className="h-3 w-auto shrink-0 text-red max-[359px]:hidden" />
          <div className="grid flex-1 auto-cols-fr grid-flow-col gap-2">
            <OrderButton
              links={links}
              placement="sticky"
              mode="delivery"
              label={copy.order.modes.delivery.short}
              ariaLabel={copy.order.modes.delivery.cta}
              className="btn btn-red min-h-12 px-3"
            />
            <OrderButton
              links={links}
              placement="sticky"
              mode="pickup"
              label={copy.order.modes.pickup.short}
              ariaLabel={copy.order.modes.pickup.cta}
              className="btn btn-white min-h-12 px-3"
            />
          </div>
          </>
        )}
      </div>
    </div>
  )
}

/** Reserves room at the end of the page so the bar never covers content. */
export function StickyOrderBarSpacer() {
  return <div aria-hidden className="h-[calc(4.5rem+var(--safe-bottom))] md:hidden" />
}

/**
 * The catering page's bar on phones: catering is ordered by phone, so it
 * replaces Delivery and Pickup (which order from the everyday menu).
 */
export function CateringCallBar({ phone, phoneHref }: { phone: string; phoneHref: string }) {
  return (
    <div
      data-order-bar="catering"
      style={{ viewTransitionName: 'order-bar' }}
      className="fixed inset-x-0 bottom-0 z-(--z-sticky) px-3 pb-[calc(0.6rem+var(--safe-bottom))] md:hidden"
    >
      <div className="flex items-center gap-3 rounded-card border border-white/10 bg-black/92 p-2 ps-4 shadow-raised">
        {/* Room for the whole number on phones: the mustache only from 420px. */}
        <Mustache className="h-3 w-auto shrink-0 text-red max-[419px]:hidden" />
        <span className="grid min-w-0 flex-1">
          <span className="label text-[0.62rem] tracking-[0.1em] text-ink-muted">
            {copy.catering.barKicker}
          </span>
          <span className="font-display text-lg leading-tight whitespace-nowrap">{phone}</span>
        </span>
        <a
          href={phoneHref}
          aria-label={copy.catering.barCtaLabel(phone)}
          className="btn btn-red ms-auto min-h-12 shrink-0 px-4"
          {...trackOnClick('call_click', { placement: 'catering-bar' })}
        >
          {copy.catering.barCta}
        </a>
      </div>
    </div>
  )
}
