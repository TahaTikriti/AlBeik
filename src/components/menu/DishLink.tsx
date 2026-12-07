'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

import { track, type Placement } from '@/lib/analytics'
import type { MenuItemVM } from '@/lib/data/types'

import { warmAddSheet } from '../order/bag/AddButton'
import { useOptionalBag } from '../order/bag/BagProvider'

type Props = {
  item: Pick<MenuItemVM, 'slug' | 'name' | 'href' | 'image' | 'description'> & { orderable: boolean }
  placement: Placement
  className?: string
  children: ReactNode
}

/**
 * A dish's name on a card or row; the link covers the whole card. A dish
 * sold online opens its Add sheet right there (pick, bag, pay: no page in
 * between); any other dish opens its page. Still a real link to the dish
 * page: for search engines, "open in new tab" and browsers without scripts.
 */
export function DishLink({ item, placement, className, children }: Props) {
  const bag = useOptionalBag()
  const adds = item.orderable && Boolean(bag?.online)
  return (
    <Link
      href={item.href}
      className={className}
      // The page of a dish that opens as a sheet isn't fetched ahead.
      prefetch={adds ? false : undefined}
      aria-haspopup={adds ? 'dialog' : undefined}
      onPointerDown={adds ? warmAddSheet : undefined}
      onClick={(event) => {
        if (!adds || !bag || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        event.preventDefault()
        track('order_sheet_open', { item: item.slug, placement, mode: 'pickup' })
        bag.openAdd({ slug: item.slug, name: item.name, image: item.image, description: item.description })
      }}
    >
      {children}
    </Link>
  )
}
