import { describe, expect, it } from 'vitest'

import { environmentBadge } from './environment'

describe('which environment the site is running in', () => {
  it('says nothing on the real site, or with online ordering off', () => {
    expect(environmentBadge('clover', { CLOVER_ENV: 'production' })).toBeNull()
    expect(environmentBadge(null, {})).toBeNull()
  })

  it('names demo ordering and the Clover sandbox', () => {
    expect(environmentBadge('preview', {})?.tone).toBe('demo')
    expect(environmentBadge('clover', { CLOVER_ENV: 'sandbox' })?.tone).toBe('test')
  })
})
