import { describe, expect, it } from 'vitest'

import { cloverUrls, getCardConfig, ignoresAdmin, isTestCopy, pickupMode, reportsSales } from './config'
import { CardError } from './types'

const full = {
  CLOVER_MERCHANT_ID: 'MERCHANT00001',
  CLOVER_PUBLIC_KEY: 'pub',
  CLOVER_PRIVATE_KEY: 'priv',
  CLOVER_API_TOKEN: 'token',
  CLOVER_PICKUP_ORDER_TYPE_ID: 'ORDERTYPE0001',
} as unknown as NodeJS.ProcessEnv
const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv

function statusOf(mode: 'preview' | 'clover' | null, values: NodeJS.ProcessEnv) {
  try {
    getCardConfig(mode, values)
  } catch (error) {
    return error instanceof CardError ? error.status : 'other'
  }
  return 'ok'
}

describe('getCardConfig', () => {
  it('is off (404) when online ordering is off', () => {
    expect(statusOf(null, full)).toBe(404)
  })

  it('runs the demo without Clover values', () => {
    expect(getCardConfig('preview', env({}))).toEqual({ mode: 'preview' })
  })

  it('connects to production when CLOVER_ENV says so', () => {
    const config = getCardConfig('clover', { ...full, CLOVER_ENV: 'production' })
    expect(config).toMatchObject({ mode: 'clover', env: 'production', merchantId: 'MERCHANT00001' })
  })

  it('defaults to the sandbox', () => {
    expect(getCardConfig('clover', full)).toMatchObject({ mode: 'clover', env: 'sandbox' })
  })

  it('reports an incomplete connection as 503', () => {
    expect(statusOf('clover', { ...full, CLOVER_PRIVATE_KEY: '' })).toBe(503)
  })
})

describe('pickupMode: the admin decides, except on the test copy', () => {
  const live = { ...full, CLOVER_ENV: 'production' }
  it('follows the admin on the real site', () => {
    expect(pickupMode('live', live)).toBe('clover')
    expect(pickupMode('demo', live)).toBe('preview')
    expect(pickupMode('off', live)).toBeNull()
    expect(pickupMode(null, live)).toBeNull()
  })

  it('always takes sandbox orders on the test copy', () => {
    expect(pickupMode('off', { ...full, CLOVER_ENV: 'sandbox' })).toBe('clover')
    expect(pickupMode('demo', full)).toBe('clover')
  })
})

describe('isTestCopy', () => {
  it('is a copy connected to the Clover sandbox, never the real shop', () => {
    expect(isTestCopy({ ...full, CLOVER_ENV: 'sandbox' })).toBe(true)
    expect(isTestCopy(full)).toBe(true)
    expect(isTestCopy({ ...full, CLOVER_ENV: 'production' })).toBe(false)
    expect(isTestCopy(env({}))).toBe(false)
  })
})

describe('PICKUP_STAGING: a sandbox copy with its own database', () => {
  const staging = { ...full, CLOVER_ENV: 'sandbox', PICKUP_STAGING: '1' }
  const live = { ...full, CLOVER_ENV: 'production' }

  it('follows the admin like the real site, still on the sandbox', () => {
    expect(ignoresAdmin(staging)).toBe(false)
    expect(pickupMode('live', staging)).toBe('clover')
    expect(pickupMode('demo', staging)).toBe('preview')
    expect(pickupMode('off', staging)).toBeNull()
    expect(isTestCopy(staging)).toBe(true)
    expect(getCardConfig('clover', staging)).toMatchObject({ env: 'sandbox' })
  })

  it('reports sandbox sales there, never on the ordinary test copy', () => {
    expect(reportsSales(staging)).toBe(true)
    expect(reportsSales(live)).toBe(true)
    expect(reportsSales(full)).toBe(false)
  })

  it('changes nothing on the real site, and only 1 turns it on', () => {
    expect(ignoresAdmin({ ...live, PICKUP_STAGING: '1' })).toBe(false)
    expect(getCardConfig('clover', { ...live, PICKUP_STAGING: '1' })).toMatchObject({ env: 'production' })
    expect(ignoresAdmin({ ...full, PICKUP_STAGING: '' })).toBe(true)
    expect(ignoresAdmin({ ...full, PICKUP_STAGING: '0' })).toBe(true)
  })
})

describe('cloverUrls', () => {
  it('points the sandbox at Clover sandbox hosts', () => {
    expect(cloverUrls('sandbox')).toEqual({
      platform: 'https://apisandbox.dev.clover.com/v3/merchants/',
      ecommerce: 'https://scl-sandbox.dev.clover.com/v1/orders/',
      charges: 'https://scl-sandbox.dev.clover.com/v1/charges/',
      sdk: 'https://checkout.sandbox.dev.clover.com/sdk.js',
    })
  })

  it('points production at Clover production hosts', () => {
    expect(cloverUrls('production')).toEqual({
      platform: 'https://api.clover.com/v3/merchants/',
      ecommerce: 'https://scl.clover.com/v1/orders/',
      charges: 'https://scl.clover.com/v1/charges/',
      sdk: 'https://checkout.clover.com/sdk.js',
    })
  })
})

