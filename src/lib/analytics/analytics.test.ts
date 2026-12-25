import { afterEach, describe, expect, it, vi } from 'vitest'

import { flushEvents, track, trackOutcome } from './index'
import { sanitizePayload } from './privacy'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('customer analytics', () => {
  it('reports an early picker click once when the script becomes ready', () => {
    vi.stubEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', 'site')
    const send = vi.fn()
    vi.stubGlobal('window', {})
    track('dish_view', { item: 'smashed-burger', category: 'specials', placement: 'picker' })
    vi.stubGlobal('window', { umami: { track: send } })
    flushEvents()
    flushEvents()
    expect(send).toHaveBeenCalledExactlyOnceWith('dish_view', {
      item: 'smashed-burger', category: 'specials', placement: 'picker',
    })
  })

  it('never sends local attempt IDs or repeats a review after a refresh', () => {
    vi.stubEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', 'site')
    const send = vi.fn()
    vi.stubGlobal('window', { umami: { track: send } })
    const data = new Map()
    vi.stubGlobal('sessionStorage', { getItem: data.get.bind(data), setItem: data.set.bind(data) })
    trackOutcome('review', 'private-id')
    trackOutcome('review', 'private-id')
    expect(send).toHaveBeenCalledExactlyOnceWith('payment_review', { mode: 'pickup' })
    trackOutcome('review', 'another-private-id')
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('keeps the order usable when tracking is disabled, blocked or rejects', () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementation(() => { throw Error() })
    vi.stubGlobal('window', { umami: { track: send } })
    vi.stubEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', '')
    track('checkout_started', { mode: 'preview' })
    vi.stubEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', 'site')
    track('bag_remove', { item: 'x@example.com' })
    expect(send).not.toHaveBeenCalled()
    track('payment_submitted', { mode: 'clover' })
    track('payment_submitted', { mode: 'clover' })
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('keeps menu campaigns but strips private URLs, query strings and fragments', () => {
    const clean = (url: string) => sanitizePayload('event', {
      url, referrer: 'https://www.instagram.com/secret?phone=123',
    })
    expect(clean('/menu?utm_source=instagram&email=test#private')).toEqual({
      url: '/menu?utm_source=instagram', referrer: 'https://www.instagram.com',
    })
    expect(clean('/order/pickup/done?utm_campaign=private&token=secret#receipt')).toEqual({
      url: '/order/pickup/done', referrer: 'https://www.instagram.com',
    })
    expect(clean('/admin/collections/menu-items')).toBe(false)
    expect(clean('/order/pickup/charge-123')).toBe(false)
    expect(sanitizePayload('identify', { url: '/' })).toBe(false)
  })
})
