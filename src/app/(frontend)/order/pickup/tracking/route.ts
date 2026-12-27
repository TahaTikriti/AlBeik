import { getPayloadClient, cmsEnabled } from '@/lib/data'
import { attemptIdFrom, readCheckoutBody } from '@/lib/pickup-card/checkout'
import { stages } from '@/lib/pickup-card/fulfillment'

/** Receipt reference stays in the request body. Never send customer or ticket details. */
export async function POST(request: Request) {
  const merchant = process.env.CLOVER_MERCHANT_ID?.trim()
  const reply = (stage: string | null) =>
    Response.json({ stage }, { headers: { 'Cache-Control': 'no-store' } })
  if (!merchant || !cmsEnabled) return reply(null)
  let id
  try {
    id = attemptIdFrom((await readCheckoutBody(request)).attemptId)
  } catch {
    return reply(null)
  }
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    collection: 'web-orders',
    overrideAccess: true,
    where: { attemptId: { equals: merchant + ':' + id }, status: { equals: 'paid' } },
    select: { fulfillment: true },
    depth: 0,
    limit: 1,
  })
  return reply(stages.find((s) => s === docs[0]?.fulfillment) ?? null)
}
