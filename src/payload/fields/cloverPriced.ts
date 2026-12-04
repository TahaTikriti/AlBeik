import type { FieldAccess } from 'payload'

type Linked = { pickupOptions?: { cloverItemId?: string | null }[] | null }

const linkedItems = (doc: unknown) =>
  ((doc as Linked | undefined)?.pickupOptions ?? []).filter((o) => o.cloverItemId).length

/**
 * Field access for prices Clover sets: a dish linked to Clover takes its
 * price and combo price from the shop every morning, so the admin shows them
 * read-only instead of letting an edit be overwritten. Scripts and the sync
 * write them with overrideAccess.
 */
export const priceEditable: FieldAccess = ({ doc }) => linkedItems(doc) === 0

/** Sizes come from Clover only when they are Clover items of their own (Wings 6 / 12). */
export const sizesEditable: FieldAccess = ({ doc }) => linkedItems(doc) < 2
