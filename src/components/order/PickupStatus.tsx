'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useOptionalBag } from './bag/BagProvider'
import { openingDetails } from './opening'
import { ui } from '../ui/classes'

type Status = {
  open: boolean
  paused: boolean
  prep: number
  opensAt?: string
  timeZone: string
  checkedAt: string
}
export function PickupStatus() {
  const path = usePathname()
  const bag = useOptionalBag()
  const active = bag?.online && (path === '/' || path === '/menu' || path === '/visit')
  const [status, setStatus] = useState<Status | null>(null)
  useEffect(() => {
    if (!active) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    async function load() {
      try {
        const response = await fetch('/order/pickup/availability', {
          cache: 'no-store',
          signal: AbortSignal.timeout(9000),
        })
        if (!response.ok) throw Error()
        const result = await response.json()
        if (!cancelled) setStatus(result)
      } catch {
        if (!cancelled) setStatus(null)
      }
      if (!cancelled) timer = setTimeout(load, 60000)
    }
    void load()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [active])
  if (!active || !status) return null
  const opening = openingDetails(Object.assign(new Error(), { detail: status }))
  return (
    <aside className="bg-charcoal text-small">
      <div className={ui.container + ' flex flex-wrap items-center justify-center gap-x-3 py-2'}>
        <strong>
          {status.open
            ? `Pickup open · about ${status.prep} min`
            : status.paused
              ? 'Pickup paused'
              : 'Pickup closed'}
        </strong>
        {!status.open && opening && (
          <span>
            Opens {opening.shop} Kansas City time
            {opening.local ? ' · ' + opening.local + ' your time' : ''}
          </span>
        )}
        {bag.contact.phoneHref && (
          <a
            className="inline-flex min-h-11 items-center text-red-text underline underline-offset-4"
            href={bag.contact.phoneHref}
          >
            Call to schedule
          </a>
        )}
      </div>
    </aside>
  )
}
