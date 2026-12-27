import type { CollectionAfterChangeHook, CollectionBeforeChangeHook } from 'payload'

import { audit } from '@/lib/hours/operations'

const TRACKED = ['price', 'comboPrice', 'sizes', 'dealPrice', 'available', 'pickupOptions'] as const
type Dish = Record<string, unknown>

/** Empty values are alike, and array rows may get new ids between versions. */
const comparable = (value: unknown) =>
  value == null || (Array.isArray(value) && !value.length)
    ? 'null'
    : JSON.stringify(value, (key, inner) => (key === 'id' ? undefined : inner))

export const dishChanges = (before: Dish, after: Dish) =>
  TRACKED.filter((key) => comparable(before[key]) !== comparable(after[key]))

/**
 * Records staff changes to a published dish. Payload's `previousDoc` is the
 * latest version, which autosave has already filled with the new values, so the
 * published dish is read just before the save and compared instead.
 */
const beforeChange: CollectionBeforeChangeHook = async ({ req, operation, data, originalDoc }) => {
  if (operation === 'update' && req.user && data._status !== 'draft') {
    const published = (await req.payload.findByID({
      collection: 'menu-items',
      id: originalDoc.id,
      depth: 0,
      draft: false,
      overrideAccess: true,
      req,
    })) as unknown as Dish
    // On req.context, not the hook's `context`: the read above replaces that object.
    // By id: one bulk edit saves many dishes with the same request.
    req.context.publishedDishes = {
      ...(req.context.publishedDishes as object | undefined),
      [originalDoc.id]: published._status === 'published' ? published : {},
    }
  }
  return data
}

const afterChange: CollectionAfterChangeHook = async ({ req, doc }) => {
  if (req.user && doc._status !== 'draft') {
    const before = (req.context.publishedDishes as Record<string, Dish> | undefined)?.[doc.id] ?? {}
    const changes = dishChanges(before, doc)
    if (changes.length) await audit(req.payload, Number(req.user.id), doc.name + ' · ' + changes.join(', '))
  }
  return doc
}

export const dishHistory = { beforeChange, afterChange }
