import { type CloverConfig, cloverUrls } from './config'

type Sandbox = CloverConfig
type JObject = Record<string, unknown>

const userAgent = 'AlBeikPickup/1.0'
export class CloverHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super('Clover request failed')
  }
}

function record(value: unknown): JObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JObject)
    : {}
}

function elements(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  const list = record(value).elements
  return Array.isArray(list) ? list : []
}

function id(value: unknown): string {
  const raw = record(value).id
  if (typeof raw !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(raw))
    throw new Error('Missing Clover ID')
  return raw
}

async function request(url: string, key: string, body?: JObject, headers?: Record<string, string>) {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + key,
      'User-Agent': userAgent,
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) {
    const data = record(await response.json().catch(() => null))
    const code = record(data.error).code ?? data.code
    throw new CloverHttpError(response.status, typeof code === 'string' ? code : undefined)
  }
  return record(await response.json())
}

function platform(config: Sandbox) {
  return cloverUrls(config.env).platform + encodeURIComponent(config.merchantId)
}

export async function createOrder(config: Sandbox, cart: JObject, name: string, note: string) {
  const order = await request(platform(config) + '/atomic_order/orders', config.restToken, {
    orderCart: { ...cart, groupLineItems: false, title: 'Pickup · ' + name, note },
  })
  return id(order)
}

function lineSignatures(value: unknown) {
  return elements(value)
    .map((item) => {
      const line = record(item)
      const extras = elements(line.modifications)
        .map((entry) => id(record(entry).modifier))
        .sort()
      return JSON.stringify([id(line.item), extras])
    })
    .sort()
}

/** Not found, too many requests, a server error or no answer: worth asking again. */
function temporary(error: unknown) {
  return !(error instanceof CloverHttpError) || [404, 429].includes(error.status) || error.status >= 500
}

/** Reads only: tries again after 0.4 s and 1.2 s when the failure looks temporary. */
async function soon<T>(read: () => Promise<T>) {
  for (const wait of [400, 1200]) {
    try {
      return await read()
    } catch (error) {
      if (!temporary(error)) throw error
      console.warn('[pickup] Clover read failed, retrying', error instanceof CloverHttpError ? error.status : error)
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
  return read()
}

export async function orderMatches(
  config: Sandbox,
  orderId: string,
  cart: JObject,
  totalCents: number,
) {
  const url = platform(config) + '/orders/' + encodeURIComponent(orderId)
  // Read one after the other, and again shortly if Clover's live system
  // doesn't return the order it has just created yet.
  const expected = lineSignatures(cart.lineItems)
  const order = await soon(async () => {
    const data = await request(url, config.restToken)
    if (!data.id || !data.orderType || data.total == null) throw new Error('Incomplete order')
    return data
  })
  const items = await soon(async () => {
    const data = await request(url + '/line_items?expand=modifications&limit=1000', config.restToken)
    if (elements(data).length < expected.length) throw new Error('Incomplete order lines')
    return lineSignatures(data)
  })
  return (
    id(order) === orderId &&
    order.total === totalCents &&
    id(order.orderType) === config.orderTypeId &&
    expected.length > 0 &&
    JSON.stringify(items) === JSON.stringify(expected)
  )
}

export async function payOrder(
  config: Sandbox,
  orderId: string,
  amount: number,
  source: string,
  attemptId: string,
  clientIp: string,
  email: string | null,
) {
  return request(
    cloverUrls(config.env).ecommerce + encodeURIComponent(orderId) + '/pay',
    config.privateKey,
    { source, amount, currency: 'usd', ecomind: 'ecom', ...(email ? { email } : {}) },
    { 'X-Forwarded-For': clientIp, 'Idempotency-Key': attemptId },
  )
}

export function confirmedCharge(data: JObject, orderId: string, amount: number): string | null {
  if (
    data.id !== orderId ||
    data.status !== 'paid' ||
    data.amount !== amount ||
    data.amount_paid !== amount ||
    String(data.currency).toLowerCase() !== 'usd'
  )
    return null
  return typeof data.charge === 'string' && data.charge ? data.charge : null
}

/**
 * A charge Clover says succeeded, for exactly this order, amount and currency,
 * with the whole amount captured. Clover's `captured` flag stays false on a paid
 * order (sandbox order GQ941G5WMTWSJ), so `amount_captured` is what counts.
 */
function succeededCharge(data: JObject, chargeId: string, orderId: string, amount: number) {
  const order = typeof data.order === 'string' ? data.order : record(data.order).id
  return (
    data.id === chargeId &&
    order === orderId &&
    data.paid === true &&
    data.status === 'succeeded' &&
    data.amount === amount &&
    data.amount_captured === amount &&
    String(data.currency).toLowerCase() === 'usd'
  )
}

/**
 * Reads whether the order was paid, for a charge response that never came back.
 * Clover's saved order can carry only the charge reference, without `status` or
 * `amount_paid` (seen on sandbox order Z8A9HXHFPT9MR): then the linked charge decides.
 */
export async function readPayment(config: Sandbox, orderId: string, amount: number) {
  const order = await request(cloverUrls(config.env).ecommerce + encodeURIComponent(orderId), config.privateKey)
  const confirmed = confirmedCharge(order, orderId, amount)
  if (confirmed) return confirmed
  const chargeId = order.charge
  // An order that states its own payment (unpaid, or underpaid) is not overruled by a charge.
  if (
    order.id !== orderId ||
    order.amount_paid !== undefined ||
    (order.status !== undefined && order.status !== 'paid') ||
    typeof chargeId !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(chargeId)
  )
    return null
  const charge = await request(cloverUrls(config.env).charges + encodeURIComponent(chargeId), config.privateKey)
  return succeededCharge(charge, chargeId, orderId, amount) ? chargeId : null
}

/**
 * Refuses unless Clover's own order is open with no payment on it. Clover
 * leaves `payments` out of an unpaid order (sandbox order QF6KA7YDQSC5Y).
 */
export async function assertUnpaidOrder(config: CloverConfig, orderId: string): Promise<void> {
  const url = platform(config) + '/orders/' + encodeURIComponent(orderId)
  // Recheck immediately before deleting. Never infer unpaid from a failed charge lookup.
  const order = await request(url + '?expand=payments', config.restToken)
  const payments = order.payments === undefined ? [] : (record(order.payments).elements ?? order.payments)
  if (
    order.id !== orderId ||
    order.paymentState !== 'OPEN' ||
    id(order.orderType) !== config.orderTypeId ||
    !Array.isArray(payments) ||
    payments.length > 0
  )
    throw new Error('Unpaid order not confirmed')
}

/** Removes only an order Clover still reports as unpaid. */
export async function cancelOrder(config: Sandbox, orderId: string) {
  await assertUnpaidOrder(config, orderId)
  const response = await fetch(platform(config) + '/orders/' + encodeURIComponent(orderId), {
    method: 'DELETE',
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + config.restToken, 'User-Agent': userAgent },
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new CloverHttpError(response.status)
}

export async function printOrder(config: Sandbox, orderId: string) {
  const event = await request(platform(config) + '/print_event', config.restToken, {
    orderRef: { id: orderId },
  })
  if (id(event.orderRef) !== orderId || !['CREATED', 'PRINTING'].includes(String(event.state))) {
    throw new Error('Clover did not acknowledge print request')
  }
  return id(event)
}

/** Online baskets have at most 50 lines. Only an explicit flag on every line confirms printing. */
export async function readKitchenTicket(config: CloverConfig, orderId: string) {
  const data = await request(
    platform(config) + '/orders/' + encodeURIComponent(orderId) + '/line_items?limit=1000',
    config.restToken,
  )
  const lines = elements(data)
  if (lines.length && lines.every((line) => record(line).printed === true))
    return 'Clover marks every item printed.'
  if (lines.some((line) => record(line).printed === true))
    return 'Clover marks some items printed. Check the remaining items with the kitchen.'
  return 'Printing is unconfirmed. Check the kitchen before printing from Clover Orders.'
}

/**
 * Refuses unless Clover's e-commerce record shows no charge. An unpaid order
 * comes back without `amount_paid`, `status` or `charge` (sandbox order
 * QF6KA7YDQSC5Y, before and after a declined card), and a paid one always links
 * its charge. Without even its amount, the answer is incomplete.
 */
export async function assertNoCharge(config: CloverConfig, orderId: string) {
  const order = await request(cloverUrls(config.env).ecommerce + encodeURIComponent(orderId), config.privateKey)
  const nothingPaid = order.amount_paid === undefined ? typeof order.amount === 'number' : order.amount_paid === 0
  const unpaidStatus = order.status === undefined || ['created', 'unpaid', 'failed'].includes(String(order.status))
  if (order.id !== orderId || order.charge != null || !nothingPaid || !unpaidStatus)
    throw new Error('Charge status uncertain')
}

/**
 * Puts the customer on a paid order, so Clover's order and payment pages show
 * who it was. A phone number the shop already has keeps its customer record,
 * name included; a new one is added, without marketing.
 */
export async function attachCustomer(config: CloverConfig, orderId: string, name: string, phone: string) {
  const customers = platform(config) + '/customers'
  // Clover's own screens store US numbers as ten digits.
  const phoneNumber = phone.replace(/^\+1/, '')
  const found = elements(
    await request(customers + '?limit=1&filter=' + encodeURIComponent('phoneNumber=' + phoneNumber), config.restToken),
  )[0]
  const [firstName = '', ...rest] = name.trim().split(/\s+/)
  const customer =
    found ??
    (await request(customers, config.restToken, {
      firstName: firstName.slice(0, 64),
      ...(rest.length ? { lastName: rest.join(' ').slice(0, 64) } : {}),
      marketingAllowed: false,
      phoneNumbers: [{ phoneNumber }],
    }))
  await request(platform(config) + '/orders/' + encodeURIComponent(orderId), config.restToken, {
    customers: [{ id: id(customer) }],
  })
}
