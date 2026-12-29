'use client'

import {KitchenBoard} from './KitchenBoard'
import type {Stage} from '@/lib/pickup-card/fulfillment'
import { useAuth } from '@payloadcms/ui'
import { useCallback, useEffect, useRef, useState } from 'react'

import { startOfDay } from '@/lib/hours'
import { closedFor } from '@/lib/hours/closedFor'
import { isDemoOrder } from '@/lib/pickup-card/demo-order'
import { watchOrders } from './watchOrders'

type Line = { name: string; quantity: number }
type WebOrder = {
  fulfillment?:Stage|null
  kitchenNote?:string|null
  scheduled?:boolean|null
  id: number
  attemptId: string
  createdAt: string
  status: 'pending' | 'paid' | 'declined' | 'review' | 'stopped'
  printStatus?: 'requested' | 'unconfirmed' | 'not-requested'
  pickupName?: string | null
  phone?: string | null
  totalCents?: number | null
  lines?: Line[] | null
  readyAt?: string | null
  cloverOrderId?: string | null
  kitchenAcknowledgedAt?: string | null
  cleanupPending?: boolean | null
}

/** Renew the two-hour sign-in once less than this is left. */
const RENEW_MS = 60 * 60_000
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const STATUS: Record<WebOrder['status'], string> = {
  paid: 'Paid',
  pending: 'Paying…',
  declined: 'Declined',
  review: 'Check in Clover',
  stopped: 'Not placed',
}

function phoneLabel(e164: string) {
  const d = e164.replace(/^\+1/, '')
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : e164
}

function ReviewPayment({ order }: { order: WebOrder }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function resolve() {
    if (!window.confirm('Have you checked Clover and confirmed there is no charge or pending authorization? This lets the customer try paying again.')) return
    setBusy(true)
    try {
      const response = await fetch(`/api/web-orders/${order.id}/resolve-unpaid`, {
        method: 'POST',
        headers: { 'X-Review-Action': 'confirm-unpaid' },
      })
      setMessage((await response.json()).message)
    } catch {
      setMessage('Could not confirm. Refresh and check Clover again.')
    } finally {
      setBusy(false)
    }
  }
  return <div className="ab-orders__note">
    Check the original payment in Clover before preparing the order or collecting payment again.
    <div>{order.cloverOrderId ? 'Clover order ' + order.cloverOrderId : 'Reference ' + order.attemptId.split(':').pop()?.slice(0,8).toUpperCase()}</div>
    <button type="button" onClick={resolve} disabled={busy}>I verified no payment was taken</button>
    {message && <p role="status">{message}</p>}
  </div>
}

function KitchenTicket({ order }: { order: WebOrder }) {
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState('')
  if (isDemoOrder(order)) return <span>Simulated kitchen ticket</span>

  async function acknowledge() {
    if (!window.confirm('Has the kitchen confirmed receipt of this order?')) return
    setChecking(true)
    try {
      const response = await fetch(`/api/web-orders/${order.id}/acknowledge-ticket`, {
        method: 'POST',
        headers: { 'X-Kitchen-Action': 'confirm-received' },
      })
      if (!response.ok) throw new Error()
      setMessage('Kitchen receipt recorded.')
    } catch {
      setMessage('Could not record receipt. Refresh and check again.')
    } finally {
      setChecking(false)
    }
  }

  async function check() {
    setChecking(true)
    try {
      const response = await fetch(`/api/web-orders/${order.id}/kitchen-ticket`, { cache: 'no-store' })
      const result = await response.json()
      setMessage(result.message || 'Could not check this ticket. Open the original order in Clover.')
    } catch {
      setMessage('Could not check this ticket. Open the original order in Clover.')
    } finally {
      setChecking(false)
    }
  }
  return (
    <div className="ab-orders__kitchen">
      <span>{order.printStatus === 'requested' ? 'Print requested' : 'Kitchen print unconfirmed'}</span>
      {order.cloverOrderId && (
        <>
          <div>Clover order {order.cloverOrderId}</div>
          <button type="button" onClick={check} disabled={checking}>
            {checking ? 'Checking…' : 'Check ticket in Clover'}
          </button>
        </>
      )}
      {order.printStatus === 'unconfirmed' && (order.kitchenAcknowledgedAt
        ? <span>Kitchen receipt confirmed by staff</span>
        : <div className="ab-dash__alert" role="alert">
            Check with the kitchen before reprinting in Clover.
            <button type="button" disabled={checking} onClick={acknowledge}>Kitchen received order</button>
          </div>)}
      {message && <div role="status">{message}</div>}
    </div>
  )
}

/** A short two-note chime, made in the browser (no sound file to load). */
function chime(context: AudioContext) {
  const start = context.currentTime
  for (const [i, frequency] of [880, 1318.5].entries()) {
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    const t = start + i * 0.18
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(t)
    oscillator.stop(t + 0.55)
  }
}

/**
 * Today's web orders, newest first, checked every 15 seconds (every half hour
 * once closed for the night, see watchOrders). A new paid
 * order flashes and, once sound is on, chimes. Browsers only allow sound
 * after a click, hence the button. While this screen is open it keeps itself
 * signed in, so the counter doesn't miss orders two hours into a shift.
 */
export function WebOrdersLive({ timeZone,merchant }: { timeZone: string;merchant:string }) {
  const [orders, setOrders] = useState<WebOrder[] | null>(null)
  const [error, setError] = useState(false)
  const [fresh, setFresh] = useState<Set<number>>(new Set())
  const [soundOn, setSoundOn] = useState(false)
  const [checkedAt, setCheckedAt] = useState<Date | null>(null)
  const [quiet, setQuiet] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const seen = useRef<Set<number> | null>(null)
  const { refreshCookieAsync, tokenExpirationMs } = useAuth()

  const load = useCallback(async () => {
    const since = startOfDay(timeZone).toISOString()
    const query = new URLSearchParams({
      'where[or][0][createdAt][greater_than_equal]': since,
      'where[or][1][and][0][status][equals]': 'paid',
      'where[or][1][and][1][printStatus][equals]': 'unconfirmed',
      'where[or][1][and][2][kitchenAcknowledgedAt][exists]': 'false',
      'where[or][2][cleanupPending][equals]': 'true',
      'where[or][3][status][equals]': 'review',
      'where[or][4][and][0][status][equals]':'paid',
      'where[or][4][and][1][fulfillment][in]':'new,preparing,ready',
      'where[or][4][and][2][readyAt][greater_than_equal]':new Date(Date.parse(since)-86400000).toISOString(),
      sort: '-createdAt',
      depth: '0',
      limit: '200',
    })
    try {
      // Settle any order still waiting on Clover first; a failure here only delays that.
      await fetch('/api/web-orders/reconcile', { method: 'POST', credentials: 'include' }).catch(() => null)
      const all = new Map<number, WebOrder>()
      let page = 1
      for (;;) {
        query.set('page', String(page++))
        const response = await fetch('/api/web-orders?' + query, { credentials: 'include', cache: 'no-store' })
        if (!response.ok) throw new Error(String(response.status))
        const batch = (await response.json()) as { docs: WebOrder[]; hasNextPage: boolean }
        for (const order of batch.docs) all.set(order.id, order)
        if (!batch.hasNextPage) break
      }
      const docs = [...all.values()]
      const paid = docs.filter((o) => o.status === 'paid').map((o) => o.id)
      if (seen.current) {
        const arrived = paid.filter((id) => !seen.current!.has(id))
        if (arrived.length) {
          setFresh((current) => new Set([...current, ...arrived]))
          if (audio.current?.state === 'running') chime(audio.current)
          setTimeout(
            () => setFresh((current) => new Set([...current].filter((id) => !arrived.includes(id)))),
            60_000,
          )
        }
      }
      seen.current = new Set([...(seen.current ?? []), ...paid])
      const urgent = (o: WebOrder) => o.status === 'paid' && o.printStatus === 'unconfirmed' && !o.kitchenAcknowledgedAt
      setOrders(docs.sort((a,b) => Number(urgent(b)) - Number(urgent(a))))
      setError(false)
      setCheckedAt(new Date())
    } catch {
      setError(true)
    }
  }, [timeZone])

  useEffect(
    () =>
      watchOrders({
        load,
        closedFor: async () => {
          const response = await fetch('/order/pickup/availability', {
            cache: 'no-store',
            signal: AbortSignal.timeout(9000),
          })
          if (!response.ok) throw new Error(String(response.status))
          return closedFor(await response.json())
        },
        onQuiet: setQuiet,
      }),
    [load],
  )

  // Each check moves checkedAt, so this looks at the sign-in at every check.
  useEffect(() => {
    if (!checkedAt || !tokenExpirationMs) return
    if (tokenExpirationMs - checkedAt.getTime() < RENEW_MS) void refreshCookieAsync()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per check, not per renewed token
  }, [checkedAt])

  function toggleSound() {
    if (soundOn) {
      void audio.current?.suspend()
      setSoundOn(false)
      return
    }
    audio.current ??= new AudioContext()
    void audio.current.resume().then(() => chime(audio.current!))
    setSoundOn(true)
  }

  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit' })
  const today = startOfDay(timeZone).toISOString()
  const paid = (orders ?? []).filter((o) => o.status === 'paid' && o.createdAt >= today && !isDemoOrder(o))
  const total = paid.reduce((sum, o) => sum + (o.totalCents ?? 0), 0)

  return (
    <div className="ab-orders">
      <header className="ab-dash__head">
        <div>
          <h1 className="ab-dash__title">Web orders today</h1>
          <p className="ab-dash__lede">
            {paid.length} paid · {money.format(total / 100)}
            {checkedAt ? ` · checked ${checkedAt.toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit', second: '2-digit' })}` : ''}
          </p>
          {quiet ? (
            <p className="ab-dash__lede" role="status">
              Pickup is closed, so this checks every 30 minutes until opening. Tap anywhere to check now.
            </p>
          ) : null}
        </div>
        <button type="button" className={`ab-orders__sound${soundOn ? ' is-on' : ''}`} onClick={toggleSound} aria-pressed={soundOn}>
          {soundOn ? 'Sound on' : 'Turn sound on'}
        </button>
      </header>

      {error ? (
        <p className="ab-dash__alert" role="alert">
          Couldn’t check for orders. It keeps trying; reload if it doesn’t clear.
        </p>
      ) : null}

      {orders&&<KitchenBoard timeZone={timeZone} refresh={load} tickets={orders.filter(o=>o.status==='paid'&&!isDemoOrder(o)&&!o.cleanupPending&&o.fulfillment&&o.attemptId.startsWith(merchant+':'))}/>}
      {orders === null ? (
        <p className="ab-dash__lede">Loading…</p>
      ) : orders.length === 0 ? (
        <p className="ab-dash__lede">No web orders yet today.</p>
      ) : (
        <ul className="ab-orders__list">
          {orders.map((order) => (
            <li
              key={order.id}
              className={`ab-orders__row is-${order.status}${fresh.has(order.id) ? ' is-new' : ''}`}
            >
              <div className="ab-orders__when">
                <strong>{order.createdAt < today && new Date(order.createdAt).toLocaleDateString('en-US', {timeZone}) + ' '}{time(order.createdAt)}</strong>
                {order.readyAt && order.status === 'paid' ? <span>ready {time(order.readyAt)}</span> : null}
              </div>
              <div className="ab-orders__who">
                <strong>{order.pickupName || 'Guest'}</strong>
                {order.phone ? <a href={`tel:${order.phone}`}>{phoneLabel(order.phone)}</a> : null}
              </div>
              <ul className="ab-orders__items">
                {(order.lines ?? []).map((line, i) => (
                  <li key={i}>
                    {line.quantity} × {line.name}
                  </li>
                ))}
              </ul>
              <div className="ab-orders__money">
                <strong>{order.totalCents != null ? money.format(order.totalCents / 100) : '—'}</strong>
                <span className="ab-orders__status">
                  {order.status === 'paid' && isDemoOrder(order) ? 'Demo, not charged' : STATUS[order.status]}
                </span>
                {order.cleanupPending && <div role="alert">Check unpaid order {order.cloverOrderId} in Clover before preparing.</div>}
                {order.status === 'paid' && <KitchenTicket order={order} />}
              </div>
              {order.status === 'review' ? (
                <ReviewPayment order={order} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
