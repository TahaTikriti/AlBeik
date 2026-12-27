import { CardError, type CardClient } from './types'

export type CloverEnv = 'sandbox' | 'production'

export type CardConfig =
  | { mode: 'preview' }
  | {
      mode: 'clover'
      env: CloverEnv
      merchantId: string
      publicKey: string
      privateKey: string
      restToken: string
      orderTypeId: string
    }

export type CloverConfig = Extract<CardConfig, { mode: 'clover' }>

const HOSTS: Record<CloverEnv, { platform: string; ecommerce: string; charges: string; sdk: string }> = {
  sandbox: {
    platform: 'https://apisandbox.dev.clover.com/v3/merchants/',
    ecommerce: 'https://scl-sandbox.dev.clover.com/v1/orders/',
    charges: 'https://scl-sandbox.dev.clover.com/v1/charges/',
    sdk: 'https://checkout.sandbox.dev.clover.com/sdk.js',
  },
  production: {
    platform: 'https://api.clover.com/v3/merchants/',
    ecommerce: 'https://scl.clover.com/v1/orders/',
    charges: 'https://scl.clover.com/v1/charges/',
    sdk: 'https://checkout.clover.com/sdk.js',
  },
}

export function cloverUrls(env: CloverEnv) {
  return HOSTS[env]
}

/** The admin's Online ordering choice (Site settings → Ordering). */
export type OnlineOrdering = 'off' | 'demo' | 'live'
/** `preview` simulates payments with a fixture menu; `clover` charges through Clover. */
export type PickupMode = CardConfig['mode']

/**
 * The green test copy: a deployment holding Clover sandbox keys (CLOVER_ENV
 * isn't `production`). It shares the live site's database, so it ignores the
 * admin's Online ordering choice and opening hours and takes test orders at
 * any hour.
 */
export function isTestCopy(env: NodeJS.ProcessEnv = process.env) {
  return env.CLOVER_ENV?.trim() !== 'production' && Boolean(env.CLOVER_MERCHANT_ID?.trim())
}

/**
 * True on the test copy, unless PICKUP_STAGING=1. That setting is for a sandbox
 * copy with its own database: it follows the admin's ordering mode, opening
 * hours, pauses, busy periods and special dates like the real site, so they can
 * be tested. It has no effect with CLOVER_ENV=production.
 */
export function ignoresAdmin(env: NodeJS.ProcessEnv = process.env) {
  return isTestCopy(env) && env.PICKUP_STAGING?.trim() !== '1'
}

/** Whether the admin's sales report counts this copy's orders: the real shop, or a staging copy. */
export function reportsSales(env: NodeJS.ProcessEnv = process.env) {
  return env.CLOVER_ENV?.trim() === 'production' || (isTestCopy(env) && !ignoresAdmin(env))
}

/** How the site sells: the admin decides, except on the test copy. Null when ordering is off. */
export function pickupMode(
  setting: OnlineOrdering | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
): PickupMode | null {
  if (ignoresAdmin(env) || setting === 'live') return 'clover'
  return setting === 'demo' ? 'preview' : null
}

/** Every Clover key is server-side only except the public iframe key. CLOVER_ENV picks sandbox or production. */
export function getCardConfig(mode: PickupMode | null, env: NodeJS.ProcessEnv = process.env): CardConfig {
  if (mode === 'preview') return { mode }
  if (mode !== 'clover') throw new CardError('Online pickup is switched off.', 404)
  const cloverEnv: CloverEnv = env.CLOVER_ENV?.trim() === 'production' ? 'production' : 'sandbox'
  const merchantId = env.CLOVER_MERCHANT_ID?.trim()
  const publicKey = env.CLOVER_PUBLIC_KEY?.trim()
  const privateKey = env.CLOVER_PRIVATE_KEY?.trim()
  const restToken = env.CLOVER_API_TOKEN?.trim()
  const orderTypeId = env.CLOVER_PICKUP_ORDER_TYPE_ID?.trim()
  if (!merchantId || !publicKey || !privateKey || !restToken || !orderTypeId) {
    throw new CardError('The Clover connection is incomplete.', 503)
  }
  return {
    mode,
    env: cloverEnv,
    merchantId,
    publicKey,
    privateKey,
    restToken,
    orderTypeId,
  }
}

/** The card form's script, so a page can start loading it before the checkout; null unless Clover takes the payment. */
export function cardSdkUrl(mode: PickupMode | null, env: NodeJS.ProcessEnv = process.env): string | null {
  if (mode !== 'clover') return null
  return cloverUrls(env.CLOVER_ENV?.trim() === 'production' ? 'production' : 'sandbox').sdk
}

export function cardClientConfig(config: CardConfig): CardClient {
  if (config.mode === 'preview') return config
  return {
    mode: config.mode,
    merchantId: config.merchantId,
    publicKey: config.publicKey,
    sdkUrl: cloverUrls(config.env).sdk,
  }
}
