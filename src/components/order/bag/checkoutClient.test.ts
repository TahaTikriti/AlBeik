import { afterEach, describe, expect, it, vi } from 'vitest'

import { normalizePhone } from '@/lib/pickup-card/phone'

import { attempts, postCheckout, withTimeout, prefetchQuote, quoteKey, takeQuote, walletDetails, within } from './checkoutClient'

function fakeSession() {
  const data = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('attempts.begin', () => {
  it('refuses a second attempt while one is in flight in this tab', () => {
    fakeSession()
    const first = attempts.begin()
    expect(first).toMatch(/^[0-9a-f-]{36}$/)
    expect(attempts.begin()).toBeNull()
    expect(attempts.last()).toBe(first)
    attempts.settle(first!, 'paid')
    expect(attempts.begin()).not.toBe(first)
  })
})

describe('attempts.settle', () => {
  it.each(['pending', 'review'] as const)('keeps a %s charge locked across reloads', async (status) => {
    fakeSession()
    const id = attempts.begin()!
    attempts.settle(id, status)
    vi.resetModules()
    const { attempts: reloaded } = await import('./checkoutClient')
    expect(reloaded.pending()).toBe(id)
    expect(reloaded.begin()).toBeNull()
    expect(reloaded.last()).toBe(id)
  })

  it.each(['paid', 'declined', 'not_submitted'] as const)(
    'releases only the matching attempt after %s',
    (status) => {
      fakeSession()
      const id = attempts.begin()!
      attempts.settle(id, 'review')
      attempts.settle(id, status)
      expect(attempts.pending()).toBeNull()
      expect(attempts.last()).toBe(id)
      const next = attempts.begin()
      expect(next).toBeTruthy()
      expect(next).not.toBe(id)
      attempts.settle(id, status)
      expect(attempts.pending()).toBe(next)
      expect(attempts.begin()).toBeNull()
    },
  )

  it('does not persist a pending checkout when storage is full', () => {
    fakeSession()
    const set = sessionStorage.setItem
    let writes = 0
    sessionStorage.setItem = (key, value) => {
      if (++writes === 2) throw new Error('Quota exceeded')
      set(key, value)
    }
    expect(attempts.begin()).toBeNull()
    expect(attempts.pending()).toBeNull()
    expect(attempts.begin()).toBeTruthy()
  })
})

describe('withTimeout', () => {
  it('aborts with the caller, without AbortSignal.any (older Safari)', () => {
    vi.stubGlobal('AbortSignal', Object.assign(Object.create(AbortSignal), { any: undefined, timeout: AbortSignal.timeout }))
    const caller = new AbortController()
    const signal = withTimeout(caller.signal, 35_000)
    expect(signal.aborted).toBe(false)
    caller.abort()
    expect(signal.aborted).toBe(true)
  })

  it('aborts after the timeout', () => {
    vi.useFakeTimers()
    vi.stubGlobal('AbortSignal', Object.assign(Object.create(AbortSignal), { any: undefined, timeout: undefined }))
    const signal = withTimeout(new AbortController().signal, 1000)
    vi.advanceTimersByTime(1001)
    expect(signal.aborted).toBe(true)
  })
})

describe('postCheckout', () => {
  it('passes the status and any detail on with the error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ error: 'Gone', code: 'unavailable', lines: [1] }, { status: 409 })),
    )
    await expect(postCheckout('/quote', {})).rejects.toMatchObject({
      message: 'Gone',
      code: 'unavailable',
      status: 409,
      detail: { lines: [1] },
    })
  })
})

describe('prefetchQuote', () => {
  const bag = [{ optionId: 'TAWOUK0000001', modifierIds: ['FRIES0000001'], quantity: 2 }]

  it('shares the closed result with the drawer and checks again on the next request', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json({
        code: 'closed', error: 'Closed', opensAt: '2026-12-27T17:00:00Z',
      }, { status: 409 }))
      .mockResolvedValueOnce(Response.json({ quoteId: 'open' }))
    vi.stubGlobal('fetch', request)
    const first = prefetchQuote(bag)
    expect(prefetchQuote(bag)).toBe(first)
    await expect(first).rejects.toMatchObject({
      code: 'closed', detail: { opensAt: '2026-12-27T17:00:00Z' },
    })
    expect(takeQuote(quoteKey(bag))).toBeNull()
    await expect(prefetchQuote(bag)).resolves.toEqual({ quoteId: 'open' })
    takeQuote(quoteKey(bag))
    expect(request).toHaveBeenCalledTimes(2)
    vi.unstubAllGlobals()
  })

  it('hands the checkout the quote fetched while the bag was open, once, and only for that bag', async () => {
    const request = vi.fn(async () => Response.json({ quoteId: 'q1', totalCents: 2586 }))
    vi.stubGlobal('fetch', request)
    prefetchQuote(bag)
    prefetchQuote(bag)
    expect(request).toHaveBeenCalledTimes(1)
    expect(takeQuote(quoteKey([{ ...bag[0]!, quantity: 3 }]))).toBeNull()
    await expect(takeQuote(quoteKey(bag))).resolves.toEqual({ quoteId: 'q1', totalCents: 2586 })
    expect(takeQuote(quoteKey(bag))).toBeNull()
    vi.unstubAllGlobals()
  })
})

describe('within', () => {
  it('passes through an answer that comes in time', async () => {
    await expect(within(Promise.resolve('clv_token'), 1000, 'too slow')).resolves.toBe('clv_token')
  })

  it('gives up with the message when no answer comes', async () => {
    vi.useFakeTimers()
    const never = new Promise<string>(() => {})
    const result = expect(within(never, 60000, 'The card check didn’t finish.')).rejects.toThrow(
      'The card check didn’t finish.',
    )
    await vi.advanceTimersByTimeAsync(60000)
    await result
  })
})

describe('walletDetails', () => {
  const apple = { givenName: 'Sara', familyName: 'Haddad', phoneNumber: '+1 816-216-1703' }

  it('fills an empty form from the Apple Pay sheet', () => {
    expect(walletDetails({ name: '', phone: '', email: '' }, apple)).toEqual({
      name: 'Sara Haddad',
      phone: '+1 816-216-1703',
      email: '',
    })
  })

  it('keeps what the customer typed, except a phone that would be refused', () => {
    expect(walletDetails({ name: ' Omar ', phone: '(913) 555-0100', email: 'o@example.com' }, apple)).toEqual({
      name: 'Omar',
      phone: '(913) 555-0100',
      email: 'o@example.com',
    })
    expect(walletDetails({ name: 'Omar', phone: '816', email: '' }, apple).phone).toBe('+1 816-216-1703')
  })

  it('leaves the details alone when the sheet gives nothing', () => {
    expect(walletDetails({ name: 'Omar', phone: '816', email: '' })).toEqual({ name: 'Omar', phone: '816', email: '' })
  })
})

describe('normalizePhone', () => {
  it('takes US numbers however the sheet writes them, and no other country’s', () => {
    expect(normalizePhone('+1 (816) 216-1703')).toBe('+18162161703')
    expect(normalizePhone('816-216-1703')).toBe('+18162161703')
    expect(normalizePhone('+961 3 123 456')).toBeNull()
  })
})
