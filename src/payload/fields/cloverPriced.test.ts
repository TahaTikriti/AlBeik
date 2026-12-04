import type { FieldAccessArgs } from 'payload'
import { describe, expect, it } from 'vitest'

import { priceEditable, sizesEditable } from './cloverPriced'

/** The admin passes the saved dish as `doc` (none yet for a new dish). */
const saved = (doc?: object) => ({ doc }) as unknown as FieldAccessArgs
const option = (cloverItemId: string, label = 'Regular') => ({ label, cloverItemId })

describe('prices the admin leaves to Clover', () => {
  it('locks the price and combo price of a dish linked to Clover', () => {
    expect(priceEditable(saved({ pickupOptions: [option('FALAFELLIVE01')] }))).toBe(false)
    expect(priceEditable(saved({ pickupOptions: [] }))).toBe(true)
    expect(priceEditable(saved({}))).toBe(true)
    // A new dish has no saved doc yet.
    expect(priceEditable(saved())).toBe(true)
  })

  it('locks size prices only when the sizes are Clover items of their own', () => {
    const wings = [option('WINGS6PCS0001', '6 pieces'), option('WINGS12PCS001', '12 pieces')]
    expect(sizesEditable(saved({ pickupOptions: wings }))).toBe(false)
    expect(sizesEditable(saved({ pickupOptions: [option('FALAFELLIVE01')] }))).toBe(true)
  })
})
