'use client'
import { useRowLabel } from '@payloadcms/ui'
import { formatPrice } from '@/lib/text'
import type { Catering } from '@/payload-types'

type Section = NonNullable<Catering['sections']>[number]
export function SectionLabel() {
  const { data, rowNumber } = useRowLabel<Section>()
  const items = data?.items ?? []
  const visible = items.filter((i) => i?.available !== false).length
  return (
    <span>
      {data?.title || `Section ${(rowNumber ?? 0) + 1}`} ·{' '}
      {data?.hidden ? 'Hidden' : `${visible} of ${items.length} available`}
    </span>
  )
}
export function ItemLabel() {
  const { data, rowNumber } = useRowLabel<NonNullable<Section['items']>[number]>()
  return (
    <span>
      {data?.name || `Item ${(rowNumber ?? 0) + 1}`}
      {typeof data?.price === 'number' && ` · ${formatPrice(data.price)} ${data.unit ?? ''}`}
      {data?.available === false && ' · Hidden'}
    </span>
  )
}
