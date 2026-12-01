import type { CategoryVM, MenuItemVM } from './types'

/**
 * "Goes well with" on a dish page: what to order next without going back to
 * the menu. A main gets a starter, a side (a salad when its combo already has
 * fries), a drink and a dessert; anything else leads to the favourite mains.
 * Picked by menu section, so the client's own dishes and photos drive it.
 */
type Role = 'starter' | 'salad' | 'side' | 'main' | 'extra' | 'drink' | 'dessert'

// Category slugs (they stay put when the client renames a section). Unknown ones count as mains.
const ROLES: Record<string, Role> = {
  'start-with-the-good-stuff': 'starter',
  'fresh-from-the-garden': 'salad',
  'sides-worth-sharing': 'side',
  'add-ons': 'extra',
  drinks: 'drink',
  'something-sweet': 'dessert',
}

const roleOf = (slug: string): Role => ROLES[slug] ?? 'main'

function plan(item: MenuItemVM, role: Role): Role[] {
  if (role === 'main') return ['starter', item.comboPrice !== null ? 'salad' : 'side', 'drink', 'dessert']
  if (role === 'dessert') return ['main', 'main', 'starter', 'drink']
  if (role === 'drink') return ['main', 'main', 'starter', 'dessert']
  return ['main', 'main', 'drink', 'dessert']
}

/** Orderable online first, then the menu's favourites, then dishes with a photo, then menu order. */
const score = (item: MenuItemVM) =>
  (item.pickup ? 4 : 0) + (item.tags.includes('signature') ? 2 : 0) + (item.image ? 1 : 0)

export function pairings(item: MenuItemVM, categories: CategoryVM[], count = 4): MenuItemVM[] {
  const pool = categories
    .flatMap((category) => category.items.map((dish) => ({ dish, role: roleOf(category.slug), section: category.slug })))
    .filter(({ dish }) => dish.id !== item.id)
    .map((entry, order) => ({ ...entry, order }))
    .sort((a, b) => score(b.dish) - score(a.dish) || a.order - b.order)
  const picked: typeof pool = []
  for (const role of plan(item, roleOf(item.category.slug))) {
    const next = pool.find(
      (entry) =>
        entry.role === role &&
        !picked.includes(entry) &&
        // Two mains come from two different sections: a sandwich and a platter, not two sandwiches.
        !(role === 'main' && picked.some((p) => p.section === entry.section)),
    )
    if (next) picked.push(next)
  }
  return picked.slice(0, count).map((entry) => entry.dish)
}
