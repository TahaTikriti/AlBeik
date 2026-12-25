/** Demo ordering's stand-in for a Clover order number: nothing was charged, nothing reached Clover. */
export const DEMO_ORDER_PREFIX = 'TEST-'

export function isDemoOrder(order: { cloverOrderId?: string | null }): boolean {
  return order.cloverOrderId?.startsWith(DEMO_ORDER_PREFIX) ?? false
}
