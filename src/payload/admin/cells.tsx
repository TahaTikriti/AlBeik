import type { DefaultServerCellComponentProps } from 'payload'

import { isDemoOrder } from '@/lib/pickup-card/demo-order'

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** List cells in plain words: "$11.65" or a dash, not "<No Combo price>". */
export function PriceCell({ cellData }: DefaultServerCellComponentProps) {
  return <span>{typeof cellData === 'number' ? USD.format(cellData) : '–'}</span>
}

/** "On the menu" reads Yes / Hidden instead of true / false. */
export function AvailableCell({ cellData }: DefaultServerCellComponentProps) {
  return cellData === false ? (
    <span style={{ color: '#d8262f', fontWeight: 600 }}>Hidden</span>
  ) : (
    <span>Yes</span>
  )
}

/** Totals stored in cents (web orders) shown as dollars. */
export function CentsCell({ cellData }: DefaultServerCellComponentProps) {
  return <span>{typeof cellData === 'number' ? USD.format(cellData / 100) : '–'}</span>
}

/** A web order's status in words; a demo order was never paid, whatever it says. */
export function OrderStatusCell({ cellData, field, rowData }: DefaultServerCellComponentProps) {
  if (cellData === 'paid' && isDemoOrder(rowData ?? {})) return <span>Demo, not charged</span>
  const options = field && 'options' in field && Array.isArray(field.options) ? field.options : []
  const option = options.find((o) => typeof o === 'object' && o.value === cellData)
  const label = typeof option === 'object' ? option.label : cellData
  return <span>{typeof label === 'string' ? label : '–'}</span>
}
