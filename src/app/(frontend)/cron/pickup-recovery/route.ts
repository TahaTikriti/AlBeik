import { authorized } from '@/lib/cron-auth'
import { getPayloadClient } from '@/lib/data'
import { deliverKitchenAlerts } from '@/lib/pickup-card/kitchen-alerts'
import { reconcileWebOrders } from '@/lib/pickup-card/reconcile-web-orders'

export const maxDuration = 60

export async function POST(request: Request) {
  if (!authorized(request)) return new Response('Not found', { status: 404 })
  const payload = await getPayloadClient()
  // A temporary Clover outage must not suppress alerts for other orders.
  const [orders, alerts] = await Promise.allSettled([
    reconcileWebOrders(payload),
    deliverKitchenAlerts(payload),
  ])
  if (orders.status === 'rejected' || alerts.status === 'rejected')
    return Response.json({ error: 'Recovery incomplete' }, { status: 503 })
  return Response.json({ checked: orders.value })
}
