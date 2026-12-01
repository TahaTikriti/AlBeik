import { describe, expect, it } from 'vitest'

import { environmentBadge } from './environment'

describe('which environment the site is running in', () => {
  it('says nothing on the real site, or with online ordering off', () => {
    expect(environmentBadge({ PICKUP_MODE: 'clover', CLOVER_ENV: 'production', VERCEL_ENV: 'production' })).toBeNull()
    expect(environmentBadge({})).toBeNull()
  })

  it('names demo ordering, the Clover sandbox, and live keys on a test copy', () => {
    expect(environmentBadge({ PICKUP_MODE: 'preview' })?.tone).toBe('demo')
    expect(environmentBadge({ PICKUP_MODE: 'clover', CLOVER_ENV: 'sandbox', VERCEL_ENV: 'preview' })?.tone).toBe('test')
    expect(environmentBadge({ PICKUP_MODE: 'clover', CLOVER_ENV: 'production', VERCEL_ENV: 'preview' })?.tone).toBe('live')
  })
})
