'use client'

import { useEffect, useState } from 'react'

import { track, type Placement } from '@/lib/analytics'
import { copy } from '@/theme/copy'

import { emberBurst } from '../emberBurst'
import type { AddItem } from './AddSheet'
import { importAddSheet, useBag } from './BagProvider'
import { loadProducts, prefetchProducts } from './products'

type Props = {
  item: AddItem
  placement: Placement
  className: string
  label?: string
}

/** Prices, choices and the sheet's code, the moment a finger lands on something that opens it. */
export const warmAddSheet = () => {
  void loadProducts()
  void importAddSheet()
}

/** Adds a dish to the pickup bag: opens the sheet with its options, sides and extras. */
export function AddButton({ item, placement, className, label = copy.bag.add }: Props) {
  const { openAdd } = useBag()
  const [added, setAdded] = useState(false)
  // Prices and choices load in the background, so the sheet opens complete.
  useEffect(() => {
    prefetchProducts(importAddSheet)
  }, [])
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      aria-label={copy.bag.addFor(item.name)}
      onPointerDown={warmAddSheet}
      onFocus={warmAddSheet}
      onClick={(event) => {
        emberBurst(event.currentTarget, event.clientX, event.clientY)
        track('order_sheet_open', { item: item.slug, placement, mode: 'pickup' })
        openAdd(item, (didAdd) => {
          if (!didAdd) return
          setAdded(true)
          setTimeout(() => setAdded(false), 1600)
        })
      }}
    >
      {added ? copy.bag.added + ' ✓' : label}
    </button>
  )
}
