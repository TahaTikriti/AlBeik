'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { track, trackOutcome } from '@/lib/analytics'
import type { CardClient, CardQuote, CardReceipt } from '@/lib/pickup-card/types'
import { formatPrice } from '@/lib/text'
import { copy } from '@/theme/copy'

import {rememberAttempt} from './bag/repeat'
import {Replacement} from './Replacement'
import { useBag } from './bag/BagProvider'
import { PickupCardFields, type TokenizePickupCard, type WalletPayment } from './PickupCardFields'
import {
  attempts,
  type CheckoutError,
  type ContactDetails as Details,
  DETAILS_KEY,
  donePath,
  postCheckout,
  quoteKey,
  takeQuote,
  walletDetails,
} from './bag/checkoutClient'
import { OpeningNotice } from './OpeningNotice'
import {PickupTime} from './PickupTime'
import { OrderProgress } from './OrderProgress'
import { PickupProgress } from './PickupProgress'

const money = (cents: number) => formatPrice(cents / 100)
type Quote = CardQuote & { readyAt: string }
const NO_DETAILS: Details = { name: '', phone: '', email: '' }
/** Long enough to see the checkmark in Apple's sheet, which closes when the page changes. */
const SHEET_CLOSE_MS = 1500
const SETTLED = new Set(['requote', 'not_submitted', 'closed'])

type Place = { name: string; address: string | null; mapUrl: string | null }
type Props = { client: CardClient; timeZone: string; place: Place }

/**
 * The checkout, one screen: when it'll be ready (ASAP), the order with its
 * live Clover total, who's picking up (remembered from last time), and
 * payment, with Pay always in reach. "Pay" stays off until the total on
 * screen is the one Clover just quoted for this exact bag.
 */
export function PickupCheckout({ client, timeZone, place }: Props) {
  const router = useRouter()
  const { lines, ready, dispatch, contact, openBag, subtotalCents, count, prepMinutes } = useBag()
  const [scheduledAt,setScheduledAt]=useState('')
  const [kitchenNote,setKitchenNote]=useState('')
  const bagKey=quoteKey(lines)
  const key=scheduledAt?bagKey+'@'+scheduledAt:bagKey
  const [quote, setQuote] = useState<{ key: string; value: Quote } | null>(null)
  const [quoteError, setQuoteError] = useState<{ key: string; error: CheckoutError } | null>(null)
  const [checking, setChecking] = useState(false)
  const [requote, setRequote] = useState(0)
  const [details, setDetails] = useState<Details>(NO_DETAILS)
  // Details remembered from the last order show as one line, with "Change".
  const [editDetails, setEditDetails] = useState(true)
  // Phones: a long order folds to its count and total; the receipt email is asked for only on request.
  const [showItems, setShowItems] = useState<boolean | null>(null)
  const [showEmail, setShowEmail] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dropped, setDropped] = useState<{name:string;slug:string}[]>([])
  const latestLines = useRef(lines)
  useEffect(() => {
    latestLines.current = lines
  }, [lines])
  const [fieldsReady, setFieldsReady] = useState(false)
  const tokenize = useRef<TokenizePickupCard | null>(null)
  const previewSource = useRef<'preview' | 'preview-decline'>('preview')
  const lock = useRef(false)
  const [applePaySlot, setApplePaySlot] = useState<HTMLElement | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const errorBox = useRef<HTMLParagraphElement>(null)

  // A payment still in flight in this tab: show its status, never a second Pay.
  useEffect(() => {
    if (attempts.pending()) router.replace(donePath)
  }, [router])

  // Remembered details from the last order on this device (after hydration).
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(DETAILS_KEY) ?? 'null') as Partial<Details> | null
        if (!saved || typeof saved !== 'object') return
        const restored = {
          name: String(saved.name ?? '').slice(0, 80),
          phone: String(saved.phone ?? '').slice(0, 32),
          email: String(saved.email ?? '').slice(0, 254),
        }
        setDetails((current) => (current.name || current.phone ? current : restored))
        if (restored.name.trim() && restored.phone.replace(/\D/g, '').length >= 10) setEditDetails(false)
      } catch {
        // Nothing saved, or storage blocked.
      }
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  const started = useRef(false)
  useEffect(() => {
    if (started.current || !ready || !count || attempts.pending()) return
    started.current = true
    track('checkout_started', { mode: client.mode })
  }, [ready, count, client.mode])

  // Price the bag whenever it changes.
  useEffect(() => {
    if (!ready || bagKey === '[]') return
    const controller = new AbortController()
    // Priced already while the bag drawer was open: no wait. After a retry or a change found by Pay, always anew.
    const early = requote || scheduledAt ? null : takeQuote<Quote>(key)
    const timer = setTimeout(() => {
      ;(early ?? postCheckout<Quote>('/quote', { lines: JSON.parse(bagKey),scheduledAt, ...(requote ? { fresh: true } : {}) }, controller.signal))
        .then((value) => {
          if (controller.signal.aborted) return
          setChecking(false)
          setQuote({ key, value })
          setQuoteError(null)
        })
        .catch((e: CheckoutError) => {
          if (controller.signal.aborted) return
          setChecking(false)
          track('quote_failed', {
            reason: e.code === 'closed' || e.code === 'unavailable' ? e.code : 'other',
          })
          const gone = e.code === 'unavailable' && Array.isArray(e.detail?.lines) ? new Set(e.detail.lines) : null
          if (gone?.size) {
            // Sold out or off the menu since the bag was filled: drop just those, then re-price.
            dispatch({ type: 'replace', lines: latestLines.current.filter((_, index) => !gone.has(index)) })
            const removed=latestLines.current.filter((_,index)=>gone.has(index)).map(({slug,name})=>({slug,name}))
            setDropped(list=>list.concat(removed))
            return
          }
          setQuoteError({ key, error: e })
        })
    }, early ? 0 : 150)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key, bagKey, scheduledAt, ready, requote, dispatch])

  const retry = useCallback(() => {
    setChecking(true)
    setRequote((n) => n + 1)
  }, [])
  const fresh = quote?.key === key && quoteError?.key !== key ? quote.value : null
  // The last quote's times stay up while a changed bag is re-priced.
  const plan = quote?.value ?? null
  const closed = quoteError?.key === key && quoteError.error.code === 'closed' ? quoteError.error : null
  const problem = quoteError?.key === key && !closed ? quoteError.error.message : null
  const clock = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit' })

  function showError(message: string) {
    setError(message)
    requestAnimationFrame(() => errorBox.current?.focus())
  }

  const pay = useCallback(
    async (wallet?: WalletPayment): Promise<boolean> => {
      if (lock.current || !fresh) return false
      if (attempts.pending()) {
        router.replace(donePath)
        return false
      }
      const contactDetails = walletDetails(details, wallet?.contact)
      if (wallet?.contact) {
        // Apple's sheet filled what was missing: show it, and check it as if it had been typed.
        flushSync(() => setDetails(contactDetails))
      }
      if (!form.current?.checkValidity()) {
        // A remembered detail that no longer passes: open the fields to fix it.
        setEditDetails(true)
        requestAnimationFrame(() => form.current?.reportValidity())
        return false
      }
      lock.current = true
      setBusy(true)
      setError('')
      let attemptId: string | null = null
      let sent = false
      // Stays locked while the confirmation page loads: a tap then would be a second order.
      let leaving = false
      try {
        const source =
          wallet?.token ?? (client.mode === 'preview' ? previewSource.current : await tokenize.current?.())
        if (!source) throw new Error(copy.checkout.fieldsLoading)
        try {
          localStorage.setItem(DETAILS_KEY, JSON.stringify(contactDetails))
        } catch {
          // Not remembered; nothing else changes.
        }
        attemptId = attempts.begin()
        if (!attemptId) {
          if (!attempts.pending()) {
            showError('Allow site storage or use another browser before paying. No payment was submitted.')
            return false
          }
          leaving = true
          router.replace(donePath)
          return false
        }
        if(client.mode==='clover')rememberAttempt(attemptId,latestLines.current)
        sent = true
        track('payment_submitted', { mode: client.mode })
        const receipt = await postCheckout<CardReceipt>('/pay', {
          attemptId,
          quoteId: fresh.quoteId,
          lines: JSON.parse(bagKey),scheduledAt,kitchenNote,
          pickupName: contactDetails.name,
          phone: contactDetails.phone,
          email: contactDetails.email || undefined,
          source,
        })
        if (receipt.status === 'declined') {
          trackOutcome('declined', attemptId)
          attempts.settle(attemptId, 'declined')
          showError(copy.checkout.declined)
          return false
        }
        leaving = true
        const paid = receipt.status === 'paid'
        if (wallet?.settled) {
          wallet.settled(paid)
          await new Promise((resolve) => setTimeout(resolve, SHEET_CLOSE_MS))
        }
        router.replace(donePath)
        return paid
      } catch (e) {
        const failure = e as CheckoutError
        if (failure.code && SETTLED.has(failure.code)) {
          // Clover was never charged: this tab can try again.
          if (attemptId) attempts.settle(attemptId, 'not_submitted')
          showError(failure.message)
          setRequote((n) => n + 1)
        } else if (sent) {
          leaving = true
          router.replace(donePath)
        } else {
          showError(failure.message || copy.checkout.fieldsLoading)
        }
        return false
      } finally {
        if (!leaving) {
          lock.current = false
          setBusy(false)
        }
      }
    },
    [client.mode, details, fresh, bagKey,scheduledAt,kitchenNote, router],
  )

  function submit(event: FormEvent) {
    event.preventDefault()
    void pay()
  }

  if (!ready || (lines.length && !quote && quoteError?.key !== key)) {
    return <PickupProgress label={copy.checkout.checkingHours} />
  }
  if (!lines.length) {
    return (
      <div className="grid justify-items-start gap-4">
        {dropped.length>0&&<Replacement removed={dropped}/>}
        <p className="text-lg">{copy.bag.empty}</p>
        <Link href="/menu" className="btn btn-red">
          {copy.bag.emptyCta}
        </Link>
      </div>
    )
  }

  const update = (field: keyof Details) => (event: { target: { value: string } }) =>
    setDetails((current) => ({ ...current, [field]: event.target.value }))
  const input =
    'h-tap w-full rounded-control border border-white/30 bg-black px-3 text-base font-normal text-white focus-visible:border-red-text'
  const pickupTime=<PickupTime value={scheduledAt} timeZone={timeZone} phone={contact.phoneHref} disabled={busy} onChange={setScheduledAt}/>
  const asapLabel = scheduledAt?'Scheduled · '+new Date(scheduledAt).toLocaleString('en-US',{timeZone,weekday:'short',hour:'numeric',minute:'2-digit'}):plan ? copy.checkout.asapAt(clock(plan.readyAt)) : copy.checkout.asapIn(prepMinutes)

  const itemsOpen = showItems ?? lines.length <= 2
  const emailOpen = showEmail || Boolean(details.email)

  const summary = (
    <Card
      title={copy.checkout.bag}
      action={
        <span className="flex items-center gap-3">
          {lines.length > 2 ? (
            <button
              type="button"
              aria-expanded={itemsOpen}
              onClick={() => setShowItems(!itemsOpen)}
              className="label min-h-tap px-1 text-[0.7rem] text-ink-muted underline-offset-4 hover:underline md:hidden"
            >
              {itemsOpen ? copy.checkout.hideItems : copy.checkout.showItems(count)}
            </button>
          ) : null}
          <button
            type="button"
            onClick={openBag}
            className="label min-h-tap px-1 text-[0.7rem] text-red-text underline-offset-4 hover:underline"
          >
            {copy.checkout.edit}
          </button>
        </span>
      }
    >
      <ul className={`gap-2.5 ${itemsOpen ? 'grid' : 'hidden md:grid'}`}>
        {lines.map((line, index) => {
          const quoted = fresh?.lines[index]
          const parts = [line.label !== 'Regular' ? line.label : '', ...line.modifierNames].filter(Boolean)
          return (
            <li key={index} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-3">
              <span className="font-display text-lg tabular-nums text-red-text">{line.quantity}×</span>
              <div className="min-w-0">
                <p className="font-semibold">{line.name}</p>
                {parts.length ? <p className="text-small text-ink-muted">{copy.checkout.lineOptions(parts)}</p> : null}
              </div>
              <span className="tabular-nums">{money((quoted?.unitCents ?? line.unitCents) * line.quantity)}</span>
            </li>
          )
        })}
      </ul>
      <dl
        className={`grid gap-1.5 text-small tabular-nums md:border-t md:border-white/15 md:pt-4 ${itemsOpen ? 'border-t border-white/15 pt-4' : ''}`}
        aria-live="polite"
      >
        <div className="flex justify-between">
          <dt>{copy.bag.subtotalLine(count)}</dt>
          <dd>{money(fresh?.subtotalCents ?? subtotalCents)}</dd>
        </div>
        {!closed && !problem ? (
          <>
            <div className="flex justify-between">
              <dt>{copy.checkout.tax}</dt>
              <dd>{fresh ? money(fresh.taxCents) : <Pending />}</dd>
            </div>
            <div className="flex items-baseline justify-between font-display text-2xl uppercase">
              <dt>{copy.checkout.total}</dt>
              <dd>{fresh ? money(fresh.totalCents) : <Pending wide />}</dd>
            </div>
          </>
        ) : null}
      </dl>
      {closed ? <p className="text-small text-ink-muted">{copy.checkout.closedTotal}</p> : null}
      {dropped.length>0&&<Replacement removed={dropped}/>}
      {problem ? (
        <div role="alert" className="grid gap-3">
          <p className="font-semibold text-red-text">{problem}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-red min-h-11 px-5" onClick={() => setRequote((n) => n + 1)}>
              {copy.checkout.retryQuote}
            </button>
            {contact.phoneHref ? (
              <a href={contact.phoneHref} className="btn btn-ghost min-h-11 px-5 text-white hover:text-black focus-visible:text-black">
                {copy.bag.call}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </Card>
  )

  if (closed) {
    return (
      <div className="grid max-w-xl gap-5">
        <section className="grid gap-4 rounded-card border border-white/15 p-5">
          <OpeningNotice error={closed} onOpen={retry} />
          <p className="text-small">{copy.checkout.closedBag}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link href="/menu" className="btn btn-red min-h-12 px-3">{copy.checkout.browse}</Link>
            <button
              type="button"
              disabled={checking}
              onClick={retry}
              className="btn btn-ghost min-h-12 px-3 text-white hover:text-black focus-visible:text-black"
            >
              {checking ? copy.checkout.checkingHours : copy.checkout.checkHours}
            </button>
          </div>
          {pickupTime}
          <div className="flex flex-wrap gap-x-5 text-small text-ink-muted">

            <Link href="/order/delivery" className="inline-flex min-h-11 items-center underline underline-offset-4">
              {copy.bag.apps}
            </Link>
          </div>
        </section>
        {summary}
      </div>
    )
  }

  const payLabel = busy
    ? copy.checkout.paying
    : fresh
      ? copy.checkout.pay(money(fresh.totalCents))
      : problem
        ? copy.checkout.payWaiting
        : copy.checkout.checking

  return (
    <form
      ref={form}
      onSubmit={submit}
      className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] md:items-start md:gap-8"
    >
      {/* Paying: the whole screen says so, until the confirmation page takes over. */}
      {busy ? (
        <div className="fixed inset-0 z-(--z-sheet) grid place-items-center bg-black px-gutter">
          <OrderProgress steps={copy.checkout.paySteps} />
        </div>
      ) : null}
      <div className="grid min-w-0 gap-5">
        {pickupTime}
        <details className="rounded-card bg-charcoal p-4">
          <summary className="cursor-pointer font-semibold">Special instructions (optional)</summary>
          <label className="mt-3 grid gap-2 text-small">Kitchen request
            <input className={input} value={kitchenNote} onChange={event=>setKitchenNote(event.target.value)} disabled={busy} maxLength={100} placeholder="For example, no onions"/>
          </label>
          <p className="mt-2 text-small text-ink-muted">Requests aren’t guaranteed. Call us about allergies before ordering.</p>
        </details>
        {/* When and where, in two lines: the order and Pay start on the first screen. */}
        <p className="grid gap-0.5">
          <span className="text-lg font-semibold">{asapLabel}</span>
          <span className="text-small text-ink-muted">
            {copy.checkout.pickupFrom} {place.address ?? place.name}
            {place.mapUrl ? (
              <>
                {' · '}
                <a href={place.mapUrl} className="underline underline-offset-4 hover:text-white">
                  {copy.checkout.directions}
                </a>
              </>
            ) : null}
          </span>
          {!editDetails ? (
            <span className="text-small text-ink-muted">
              {copy.checkout.pickupFor} <span className="font-semibold text-white">{details.name}</span> · {details.phone}
              {' · '}
              <button
                type="button"
                onClick={() => setEditDetails(true)}
                className="min-h-tap font-semibold text-red-text underline-offset-4 hover:underline"
              >
                {copy.checkout.change}
              </button>
            </span>
          ) : null}
        </p>

        <div className="md:hidden">{summary}</div>

        <div ref={setApplePaySlot} className="empty:hidden" />

        {/* Remembered details ride in the lines above; the fields stay in the form, folded away. */}
        <div className={editDetails ? '' : 'hidden'}>
        <Card title={copy.checkout.details}>
          <fieldset className={editDetails ? 'grid gap-4' : 'hidden'} disabled={busy}>
            <legend className="sr-only">{copy.checkout.details}</legend>
            <label className="grid gap-1 text-small font-semibold">
              {copy.checkout.name}
              <input
                name="name"
                autoComplete="name"
                maxLength={80}
                required
                pattern=".*\S.*"
                value={details.name}
                onChange={update('name')}
                className={input}
              />
            </label>
            <label className="grid gap-1 text-small font-semibold">
              {copy.checkout.phone}
              <input
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                required
                minLength={10}
                maxLength={32}
                value={details.phone}
                onChange={update('phone')}
                aria-describedby="phone-help"
                className={input}
              />
              <span id="phone-help" className="font-normal text-ink-muted">
                {copy.checkout.phoneHelp}
              </span>
            </label>
            {!emailOpen ? (
              <button
                type="button"
                onClick={() => setShowEmail(true)}
                className="min-h-tap justify-self-start text-small font-semibold text-ink-muted underline underline-offset-4 hover:text-white"
              >
                + {copy.checkout.addEmail}
              </button>
            ) : null}
            <label className={emailOpen ? 'grid gap-1 text-small font-semibold' : 'hidden'}>
              {copy.checkout.email}
              <input
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                value={details.email}
                onChange={update('email')}
                className={input}
              />
            </label>
          </fieldset>
        </Card>
        </div>

        <div className="rounded-card bg-charcoal p-5">
          <PickupCardFields
            client={client}
            amountCents={fresh?.totalCents ?? 0}
            applePaySlot={applePaySlot}
            onReady={(fn) => {
              tokenize.current = fn
              setFieldsReady(true)
            }}
            onWallet={pay}
            onPreviewSource={(source) => {
              previewSource.current = source
            }}
          />
        </div>
      </div>

      <aside className="grid gap-4 md:sticky md:top-[calc(var(--spacing-header)+1.5rem)]">
        <div className="hidden md:block">{summary}</div>
        <p ref={errorBox} tabIndex={-1} role="alert" className="font-semibold text-red-text outline-none empty:hidden">
          {error}
        </p>
        {/* Phones: Pay stays in reach at the bottom of the screen. */}
        <div className="fixed inset-x-0 bottom-0 z-(--z-sticky) border-t border-white/10 bg-black/95 px-3 pt-3 pb-[calc(0.75rem+var(--safe-bottom))] md:static md:border-0 md:bg-transparent md:p-0">
          <button
            type="submit"
            className="btn btn-red min-h-14 w-full text-lg disabled:opacity-60"
            disabled={busy || !fresh || (client.mode === 'clover' && !fieldsReady)}
          >
            {payLabel}
          </button>
          <p className="mt-2 text-center text-[0.75rem] text-ink-muted">
            {scheduledAt?'Pay now for your selected pickup time.':copy.checkout.payNote}
          </p>
        </div>
      </aside>
    </form>
  )
}

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-card bg-charcoal p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[1.3rem] uppercase tracking-[0.03em]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Pending({ wide = false }: { wide?: boolean }) {
  return (
    <span
      aria-label={copy.checkout.checking}
      className={`inline-block h-[1em] animate-pulse rounded bg-white/15 align-middle ${wide ? 'w-20' : 'w-12'}`}
    />
  )
}
