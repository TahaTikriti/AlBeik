'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import { trackOutcome } from '@/lib/analytics'
import type { CardReceipt } from '@/lib/pickup-card/types'
import { copy } from '@/theme/copy'

import {rememberPaid} from './bag/repeat'
import { useBag } from './bag/BagProvider'
import { attempts, type CheckoutError, checkoutPath, postCheckout } from './bag/checkoutClient'
import {TrackOrder} from './TrackOrder'
import { OrderProgress } from './OrderProgress'

type Status =
  | { kind: 'checking' }
  | { kind: 'missing' }
  | { kind: 'stopped'; message: string }
  | { kind: 'receipt'; receipt: CardReceipt }

export type PickupPlace = {
  name: string
  addressLines: string[]
  mapUrl: string | null
  phone: string | null
  phoneHref: string | null
}

/**
 * The confirmation: asks the server for this tab's last order until Clover
 * settles it. Never shows the kitchen ticket's print status.
 */
export function PickupWaiting({ timeZone, place }: { timeZone: string; place: PickupPlace | null }) {
  const router = useRouter()
  const { dispatch } = useBag()
  const [status, setStatus] = useState<Status>({ kind: 'checking' })
  const [polling, setPolling] = useState(true)
  const [cycle, setCycle] = useState(0)
  const cleared = useRef(false)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout>
    const CHECKS = 8
    let unknown = 0

    async function check(attemptId: string, checksLeft: number, abandon = false) {
      try {
        const receipt = await postCheckout<CardReceipt>('/status', { attemptId, ...(abandon ? { abandon } : {}) })
        if (cancelled) return
        setStatus({ kind: 'receipt', receipt })
        if (receipt.status === 'review' || receipt.status === 'declined' || receipt.status==='paid') {
          trackOutcome(receipt.status, attemptId)
        }
        if (receipt.status !== 'pending') {
          attempts.settle(attemptId, receipt.status)
          setPolling(false)
          return
        }
      } catch (error) {
        if (cancelled) return
        if ((error as CheckoutError).code === 'not_submitted') {
          attempts.settle(attemptId, 'not_submitted')
          setStatus({ kind: 'stopped', message: (error as Error).message })
          setPolling(false)
          return
        }
        if ((error as CheckoutError).status === 404) unknown++
      }
      if (checksLeft > 1) timer = setTimeout(() => void check(attemptId, checksLeft - 1), 2500)
      // The payment never reached the server: close it (no charge), so the customer can retry.
      else if (!abandon && unknown === CHECKS) void check(attemptId, 1, true)
      else setPolling(false)
    }

    // After hydration: the attempt lives in this tab's storage.
    timer = setTimeout(() => {
      const attemptId = attempts.last()
      if (attemptId) void check(attemptId, CHECKS)
      else {
        setStatus({ kind: 'missing' })
        setPolling(false)
      }
    }, 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [cycle])

  const receipt = status.kind === 'receipt' ? status.receipt : null

  // Paid: the bag has done its job. A short buzz where the phone has one.
  useEffect(() => {
    if (receipt?.status === 'paid' && !cleared.current) {
      cleared.current = true
      rememberPaid(attempts.last())
      dispatch({ type: 'clear' })
      try {
        navigator.vibrate?.(60)
      } catch {
        // No vibration here.
      }
    }
  }, [receipt?.status, dispatch])

  const pending = status.kind === 'checking' || receipt?.status === 'pending'
  const readyTime = receipt?.readyAt
    ? new Date(receipt.readyAt).toLocaleTimeString('en-US', { timeZone, weekday:'short', hour: 'numeric', minute: '2-digit' })
    : null

  let title: string
  let body: string | null = null
  if (pending) title = polling ? copy.checkout.confirming : copy.checkout.pendingTitle
  else if (receipt?.status === 'paid') title = copy.checkout.inTitle(receipt.orderId.slice(-4).toUpperCase())
  else if (receipt?.status === 'declined') {
    title = copy.checkout.declinedTitle
    body = copy.checkout.declined
  } else if (receipt?.status === 'review') {
    title = copy.checkout.reviewTitle
    body = copy.checkout.reviewBody(receipt.orderId)
  } else if (status.kind === 'stopped') {
    title = copy.checkout.stoppedTitle
    body = status.message
  } else title = copy.checkout.missingTitle
  if (pending && !polling) body = copy.checkout.pendingBody

  const paid = receipt?.status === 'paid'

  return (
    <section aria-live="polite" className="mx-auto grid max-w-xl gap-5">
      {pending && polling ? (
        // The same screen the checkout showed after Pay, on its last steps.
        <div className="grid min-h-[50dvh] place-items-center">
          <h1 className="sr-only">{title}</h1>
          <OrderProgress steps={copy.checkout.paySteps} startAt={1} />
        </div>
      ) : paid ? (
        // Unmissable: the tick, the order number, when it's ready.
        <div className="grid justify-items-center gap-3 rounded-card border-2 border-red bg-charcoal px-5 py-8 text-center">
          <span aria-hidden className="success-badge relative grid size-20 place-items-center rounded-full bg-red">
            <svg viewBox="0 0 24 24" className="size-10">
              <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
            </svg>
          </span>
          <h1 className="text-display-2">{title}</h1>
          {readyTime ? <p className="font-display text-[1.6rem] leading-none uppercase text-red-text">{copy.checkout.readyAt(readyTime)}</p> : null}
          <p className="text-ink-muted">{copy.checkout.paid}</p>
          {receipt.printStatus!=='simulated'&&<TrackOrder/>}
        </div>
      ) : (
        <h1 className="text-display-2">{title}</h1>
      )}
      {body ? <p className="text-ink-muted">{body}</p> : null}

      {paid && place ? (
        <div className="grid gap-3 rounded-card border border-white/15 p-5">
          <p className="label text-[0.7rem] text-ink-muted">{copy.checkout.pickupAt}</p>
          <address className="not-italic">
            <span className="font-semibold">{place.name}</span>
            {place.addressLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </address>
          <div className="flex flex-wrap gap-2">
            {place.mapUrl ? (
              <a href={place.mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-red min-h-11 px-5">
                {copy.checkout.directions}
              </a>
            ) : null}
            {place.phoneHref ? (
              <a href={place.phoneHref} className="btn btn-ghost min-h-11 px-5 text-white">
                {place.phone}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {(pending || receipt?.status === 'review') && !polling ? (
          <button
            type="button"
            className="btn btn-red"
            onClick={() => {
              setPolling(true)
              setCycle((n) => n + 1)
            }}
          >
            {copy.checkout.checkAgain}
          </button>
        ) : null}
        {receipt?.status === 'declined' || status.kind === 'stopped' ? (
          <button type="button" className="btn btn-red" onClick={() => router.replace(checkoutPath)}>
            {copy.checkout.tryAgain}
          </button>
        ) : null}
        {(receipt?.status === 'declined' || receipt?.status === 'review' || (pending && !polling)) &&
        place?.phoneHref ? (
          <a href={place.phoneHref} className="btn btn-ghost text-white">
            {copy.bag.call}
          </a>
        ) : null}
        {!pending ? (
          <Link href="/menu" className="btn btn-ghost text-white">
            {receipt?.status === 'paid' ? copy.checkout.orderMore : copy.checkout.backToMenu}
          </Link>
        ) : null}
      </div>
    </section>
  )
}
