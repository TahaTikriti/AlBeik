import type { CheckoutError } from './bag/checkoutClient'

export function openingDetails(error: CheckoutError, localZone?: string) {
  const { opensAt, timeZone, checkedAt } = error.detail ?? {}
  if (typeof opensAt !== 'string' || typeof timeZone !== 'string' || typeof checkedAt !== 'string')
    return null
  const date = new Date(opensAt)
  const delay = date.getTime() - Date.parse(checkedAt)
  if (!Number.isFinite(delay) || delay <= 0) return null
  const format = (zone?: string) =>
    date.toLocaleString('en-US', {
      timeZone: zone,
      weekday: 'long',
      hour: 'numeric',
      minute: '2-digit',
    })
  const shop = format(timeZone)
  const local = format(localZone)
  return { shop, local: shop === local ? null : local, delay }
}
