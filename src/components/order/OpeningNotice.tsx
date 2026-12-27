'use client'

import { useEffect } from 'react'
import { copy } from '@/theme/copy'
import type { CheckoutError } from './bag/checkoutClient'
import { openingDetails } from './opening'

export function OpeningNotice({ error, onOpen }: { error: CheckoutError; onOpen: () => void }) {
  const opening = openingDetails(error)
  const delay = opening?.delay

  // Recheck the server, never unlock payment based on the device clock.
  useEffect(() => {
    if (!delay) return
    const timer = setTimeout(onOpen, delay + 1000)
    return () => clearTimeout(timer)
  }, [delay, onOpen])

  return (
    <div role="status" className="grid gap-1">
      <p className="label text-red-text">{copy.checkout.closedTitle}</p>
      {opening ? (
        <>
          <p className="font-display text-2xl uppercase leading-tight">
            {copy.checkout.opens(opening.shop)}
          </p>
          <p className="text-small text-ink-muted">{copy.checkout.shopTime(opening.local)}</p>
        </>
      ) : (
        <p className="text-small text-ink-muted">{copy.checkout.unknownHours}</p>
      )}
    </div>
  )
}
