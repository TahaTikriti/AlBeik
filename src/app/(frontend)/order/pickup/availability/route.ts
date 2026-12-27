import {slots} from '@/lib/pickup-card/fulfillment'
import { getPickupSite } from '@/lib/data'
import { shiftWindow } from '@/lib/hours/shift'

export const dynamic = 'force-dynamic'
export async function GET() {
  const site = await getPickupSite()
  const now = new Date()
  const { slot, paused, prep } = shiftWindow(
    site.locations[0]?.openingHours ?? [],
    site.timezone,
    site.pickup.prepMinutes,
    now,
    site.pickup.shift,
  )
  const open = site.pickup.enabled && (site.pickup.alwaysOpen || slot.open)
  return Response.json(
    {
      open,
      slots:site.pickup.shift?.scheduling?slots(site,now):undefined,
      paused,
      prep,
      timeZone: site.timezone,
      checkedAt: now.toISOString(),
      opensAt: !open && site.pickup.enabled && !slot.open ? slot.opensAt?.toISOString() : null,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
