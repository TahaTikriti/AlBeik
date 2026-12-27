import { channel, steps, type Stage } from './funnel'
import type { OrderLink, OrderMode, PlatformId } from '@/lib/order'

/** Where on the site an order control was used. */
export type Placement =
  | 'menu'
  | 'item'
  | 'item-pairing'
  | 'home-hero'
  | 'home-featured'
  | 'home-final'
  | 'sticky'
  | 'header'
  | 'visit'
  | 'story'
  | 'order-page'

/** Where a directions or call link was used. */
export type ContactPlacement =
  'home-visit' | 'visit' | 'footer' | 'menu' | 'catering' | 'catering-bar'

/**
 * Every custom event the site sends. `item` is the menu item slug, or
 * "store" for the site-wide order CTA.
 */
export type AnalyticsEvents = {
  pickup_funnel: { stage: Stage }
  pickup_paid: { channel: string }
  pickup_blocked: { reason: 'closed' | 'unavailable' }
  apple_pay_result: { outcome: 'confirmed' | 'not_confirmed' | 'no_token' }

  dish_view: { item: string; category: string; placement: 'item' | 'picker' }
  add_to_bag: { item: string; combo: 'yes' | 'no' }
  bag_remove: { item: string }
  checkout_started: { mode: 'preview' | 'clover' }
  quote_failed: { reason: 'unavailable' | 'closed' | 'other' }
  payment_submitted: { mode: 'preview' | 'clover' }
  payment_review: { mode: 'pickup' }
  payment_declined: { mode: 'pickup' }
  order_sheet_open: { item: string; placement: Placement; mode: OrderMode }
  order_click: {
    item: string
    /** `web`: pickup ordered on this site. */
    platform: PlatformId | 'web'
    level: OrderLink['level']
    placement: Placement
    mode: OrderMode
  }
  directions_click: { placement: ContactPlacement }
  call_click: { placement: ContactPlacement }
  email_click: { placement: ContactPlacement }
}

type Tracker = { track: (event: string, data: Record<string, string>) => void | Promise<unknown> }
type Event = { name: string; data: Record<string, string> }
const pending: Event[] = []

// Never await analytics from an order flow, including when a blocker rejects fetch.
export function flushEvents() {
  try {
    const tracker = (window as { umami?: Tracker }).umami
    if (!tracker) return
    for (const { name, data } of pending.splice(0)) {
      void Promise.resolve(tracker.track(name, data)).catch(() => {})
    }
  } catch {
    // A blocked or broken tracker cannot interrupt checkout.
  }
}

export function track<E extends keyof AnalyticsEvents>(event: E, props: AnalyticsEvents[E]) {
  if (typeof window === 'undefined' || !process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID) return
  if ('item' in props && !/^[a-z0-9-]{1,100}$/.test(props.item)) return
  if (pending.length >= 30) pending.shift()
  if (event === 'dish_view') stage('dish')
  if (event === 'add_to_bag') stage('bag')
  if (event === 'checkout_started') stage('checkout')
  if (event === 'payment_submitted') stage('payment')
  if (event === 'quote_failed' && 'reason' in props && props.reason !== 'other')
    track('pickup_blocked', { reason: props.reason })
  pending.push({ name: event, data: props })
  flushEvents()
}

// Only the last local attempt is needed for reload and poll deduplication.
// The key and attempt ID are never included in the analytics payload.
export function trackOutcome(status: 'declined' | 'review' | 'paid', attemptId: string) {
  try {
    if (!process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID) return
    const key = 'albeik.analytics.' + status
    if (sessionStorage.getItem(key) === attemptId) return
    sessionStorage.setItem(key, attemptId)
    if (status === 'paid') {
      stage('paid')
      const source = sessionStorage.getItem('albeik.funnel.channel') ?? 'direct'
      track('pickup_paid', {
        channel: ['instagram', 'tiktok', 'google', 'other', 'direct'].includes(source)
          ? source
          : 'other',
      })
      return
    }
    track(status === 'declined' ? 'payment_declined' : 'payment_review', { mode: 'pickup' })
  } catch {
    // Without session storage we cannot deduplicate a reload.
  }
}

/**
 * Attributes that make a plain link report a click, for links rendered on the
 * server. Umami reads them and waits for the event before leaving the page.
 */
export function trackOnClick<E extends keyof AnalyticsEvents>(event: E, props: AnalyticsEvents[E]) {
  return Object.fromEntries([
    ['data-umami-event', event],
    ...Object.entries(props).map(([key, value]) => [`data-umami-event-${key}`, String(value)]),
  ]) as Record<`data-${string}`, string>
}

// A tab contributes once per stage. No customer or order identifier leaves the browser.
export function stage(name: Stage) {
  if (typeof window === 'undefined' || !process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID) return
  try {
    const key = 'albeik.funnel.'
    if (!sessionStorage.getItem(key + 'channel'))
      sessionStorage.setItem(key + 'channel', channel(window.location.href, document.referrer))
    const index = steps.indexOf(name)
    if (index > 0 && !sessionStorage.getItem(key + steps[index - 1])) return
    if (sessionStorage.getItem(key + name)) return
    sessionStorage.setItem(key + name, '1')
    track('pickup_funnel', { stage: name })
  } catch {}
}
export function rememberSource() {
  try {
    const key = 'albeik.funnel.channel'
    if (!sessionStorage.getItem(key))
      sessionStorage.setItem(key, channel(window.location.href, document.referrer))
  } catch {}
}
