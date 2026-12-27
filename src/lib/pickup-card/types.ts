import type { ImageVM } from '@/lib/data/types'

/**
 * In place of a Clover item ID on a sandbox deployment: the dish isn't linked
 * yet, so it is matched to the Clover item with its name (nothing is saved).
 */
export const MATCH_BY_NAME = 'match-by-name'

/** A dish's link to Clover: one Clover item per option (Sandwich, Combo, Half portion…). */
export type PickupLink = { slug: string; options: { label: string; cloverItemId: string }[] }

export type CardModifier = { id: string; name: string; priceCents: number }

/** A Clover modifier group as the customer chooses from it. `max: null` = no limit. */
export type CardModifierGroup = {
  id: string
  name: string
  min: number
  max: number | null
  modifiers: CardModifier[]
}

export type CardOption = {
  /** The Clover item ID. */
  id: string
  /** The site's word for it: "Sandwich", "Combo". */
  label: string
  /** Clover's item name, used on the kitchen ticket and receipt. */
  name: string
  priceCents: number
  available: boolean
  stockLimit?: number
  groups: CardModifierGroup[]
}

export type CardProduct = {
  allergenNote?:string|null
  slug: string
  name: string
  description: string | null
  image: ImageVM | null
  /** The menu section's slug ("drinks"): what the bag suggests alongside. */
  section?: string
  options: CardOption[]
}

export type CardLine = { optionId: string; modifierIds: string[]; quantity: number }
export type CardQuote = {
  subtotalCents: number
  taxCents: number
  totalCents: number
  lines: { name: string; quantity: number; unitCents: number }[]
  quoteId: string
}

export type CardReceipt = {
  orderId: string
  status: 'paid' | 'pending' | 'declined' | 'review'
  printStatus: 'simulated' | 'requested' | 'unconfirmed' | 'not-requested'
  totalCents: number
  /** ISO time the order should be ready. */
  readyAt?: string
}

export type CardClient =
  { mode: 'preview' } | { mode: 'clover'; merchantId: string; publicKey: string; sdkUrl: string }

export class CardError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    /** Sent to the browser with the message, e.g. which bag lines to drop. */
    readonly detail?: Record<string, unknown>,
  ) {
    super(message)
  }
}

/** Most units of one dish in a bag (Clover takes up to 50 line items per order). */
export const MAX_ITEM_QUANTITY = 20
