import { normalizePhone } from '@/lib/pickup-card/phone'

export const checkoutPath = '/order/pickup'
export const donePath = checkoutPath + '/done'

// The attempt in flight (until Clover settles it) and the last one, for the
// confirmation page. Per tab: a second tab can't resubmit this one.
const PENDING = 'albeik.pickup.attempt'
const LAST = 'albeik.pickup.last'
/** Name, phone and email, remembered on this device for the next order. */
export const DETAILS_KEY = 'albeik.pickup.details'

export type ContactDetails = { name: string; phone: string; email: string }
export type AppleContact = { givenName?: string; familyName?: string; phoneNumber?: string }

/** What the customer typed, with a missing name or unusable phone taken from Apple's sheet. */
export function walletDetails(typed: ContactDetails, contact?: AppleContact): ContactDetails {
  const name = typed.name.trim()
  const phone = typed.phone.trim()
  const sheetName = [contact?.givenName, contact?.familyName].map((part) => part?.trim()).filter(Boolean).join(' ')
  return {
    name: name || sheetName.slice(0, 80),
    phone: normalizePhone(phone) ? phone : contact?.phoneNumber?.trim().slice(0, 32) || phone,
    email: typed.email.trim(),
  }
}

function session(action: (storage: Storage) => string | null | void) {
  try {
    return action(sessionStorage) ?? null
  } catch {
    return null
  }
}

export const attempts = {
  pending: () => session((s) => s.getItem(PENDING)),
  last: () => session((s) => s.getItem(PENDING) ?? s.getItem(LAST)),
  /** A new attempt's ID, or null while this tab already has one in flight. */
  begin: () =>
    session((s) => {
      if (s.getItem(PENDING)) return null
      const id = crypto.randomUUID()
      s.setItem(LAST, id)
      s.setItem(PENDING, id)
      return id
    }),
  /** An old tab or an unresolved charge must never unlock a newer checkout. */
  settle: (id: string, status: 'pending' | 'review' | 'paid' | 'declined' | 'not_submitted') =>
    session((s) => {
      if (status === 'pending' || status === 'review') return
      if (s.getItem(PENDING) === id) s.removeItem(PENDING)
    }),
}

export type CheckoutError = Error & { code?: string; status?: number; detail?: Record<string, unknown> }

/** The caller's signal plus a timeout, also where AbortSignal.any is missing (Safari before 17.4). */
export function withTimeout(signal: AbortSignal | undefined, ms: number): AbortSignal {
  if (typeof AbortSignal.any === 'function' && typeof AbortSignal.timeout === 'function')
    return signal ? AbortSignal.any([signal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  signal?.addEventListener('abort', () => {
    clearTimeout(timer)
    controller.abort()
  })
  if (signal?.aborted) controller.abort()
  return controller.signal
}

/** The answer, or an error with this message if none comes within `ms`. */
export function within<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer))
}

export async function postCheckout<T>(
  route: '/quote' | '/pay' | '/status',
  data: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(checkoutPath + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: withTimeout(signal, 35000),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const { error, code, ...detail } = body as Record<string, unknown>
    throw Object.assign(new Error(typeof error === 'string' && error ? error : 'Something went wrong. Please try again.'), {
      code: typeof code === 'string' ? code : undefined,
      status: response.status,
      detail,
    })
  }
  return body
}

type QuoteLine = { optionId: string; modifierIds: string[]; quantity: number }

/** The bag as the quote route takes it; also the key a quote is kept under. */
export function quoteKey(lines: QuoteLine[]) {
  return JSON.stringify(lines.map(({ optionId, modifierIds, quantity }) => ({ optionId, modifierIds, quantity })))
}

const EARLY_MS = 45_000
let early: { key: string; at: number; quote: Promise<unknown> } | null = null

/** Prices the bag ahead (the bag drawer calls this), so the checkout opens with its total. */
export function prefetchQuote(lines: QuoteLine[]) {
  const key = quoteKey(lines)
  if (key === '[]') return
  if (early?.key === key && Date.now() - early.at < EARLY_MS) return early.quote
  const quote = postCheckout('/quote', { lines: JSON.parse(key) })
  quote.catch(() => {
    if (early?.quote === quote) early = null
  })
  early = { key, at: Date.now(), quote }
  return quote
}

/** The prefetched quote for exactly this bag, once; null when there is none. */
export function takeQuote<T>(key: string): Promise<T> | null {
  if (!early || early.key !== key || Date.now() - early.at >= EARLY_MS) return null
  const { quote } = early
  early = null
  return quote as Promise<T>
}
