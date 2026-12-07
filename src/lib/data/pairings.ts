import type { CategoryVM, MenuItemVM } from './types'

/**
 * "Goes well with" on a dish page: what completes this dish, not the same
 * four favourites everywhere. A main gets a dip or starter that isn't a
 * second helping of itself, a side its combo doesn't already include, the
 * drink that suits it and a dessert; a starter, side, drink or dessert leads
 * to what it's eaten with. Picked by menu section and by the dish's own name
 * and labels, so the client's menu drives it. Rules, in order:
 *
 * - Dishes the client chose for this dish in the admin come first.
 * - With online ordering on, only dishes that can go in the bag.
 * - Nothing that repeats the dish ("Hummus with Chicken Shawarma" beside a
 *   chicken shawarma sandwich), and no meat beside a vegan or vegetarian main.
 * - A combo already has fries and a fountain drink: neither is suggested.
 * - An add-on never costs more than the dish it goes with.
 * - Equal candidates take turns by dish, so pages don't all show the same ones.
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
// Mains made to share: they get the big mezze, not a single dip.
const SHARED = new Set(['shawarma-boxes-and-feasts'])

const roleOf = (slug: string): Role => ROLES[slug] ?? 'main'

type Entry = { dish: MenuItemVM; role: Role; section: string; order: number }
type Slot = { roles: Role[]; fit?: (entry: Entry) => number | null }

// Words that say how a dish is served, not what it is.
const GENERIC = new Set([
  'sandwich', 'platter', 'pieces', 'piece', 'with', 'and', 'albeik', 'charbroiled', 'grilled', 'grill',
  'extra', 'half', 'whole', 'small', 'large', 'side', 'for', 'the', 'box', 'feast', 'combo', 'family', 'people',
])
const words = (name: string) =>
  name.toLowerCase().split(/[^a-z]+/).filter((word) => word.length > 2 && !GENERIC.has(word))

const named = (dish: MenuItemVM, pattern: RegExp) => pattern.test(dish.name)
const plant = (dish: MenuItemVM) => dish.tags.includes('vegan') || dish.tags.includes('vegetarian')
const RED_MEAT = /beef|kafta|kabab|kebab|rib-?eye|lamb|gyro|burger|sujuk|orfali|\bgrill\b/i
const DIP = /hummus|baba|mezze/i

/** A stable number from a string: equal candidates take turns by dish. */
function turn(text: string) {
  let hash = 0
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash
}

function slots(item: MenuItemVM, role: Role, shared: boolean): Slot[] {
  const mine = new Set(words(item.name))
  const veg = plant(item)
  const combo = item.comboPrice !== null
  // Only a main sets a budget: a drink's page can still lead to a starter.
  const price = role === 'main' ? (item.price ?? Infinity) : Infinity
  /** Not a second helping of the dish, not dearer than it, no meat beside a plant main. */
  const goesWith = ({ dish }: Entry) =>
    !words(dish.name).some((word) => mine.has(word)) && (dish.price ?? 0) <= price && (!veg || plant(dish))

  const starter: Slot = {
    roles: ['starter'],
    fit: (entry) => {
      if (!goesWith(entry)) return null
      // To share: the mezze platter. For one: a dip or a small plate, the plainer the better.
      if (shared) return named(entry.dish, /mezze|mix/i) ? 3 : 0
      if (named(entry.dish, /mezze|mix/i)) return -1
      return (named(entry.dish, DIP) ? 1 : 0) - (named(entry.dish, / with /i) ? 2 : 0)
    },
  }
  const second: Slot = combo
    ? // The combo has the fries: a salad, or a second small plate.
      { roles: ['salad', 'starter'], fit: (entry) => (goesWith(entry) ? (entry.role === 'salad' ? 2 : named(entry.dish, DIP) ? 0 : 1) : null) }
    : shared || named(item, /platter|chicken$|chops|shrimp|wings/i)
      ? { roles: ['salad', 'side', 'starter'], fit: (entry) => (goesWith(entry) ? (entry.role === 'salad' ? 2 : entry.role === 'side' ? 1 : 0) : null) }
      : // A sandwich or burger without a combo: fries.
        { roles: ['side'], fit: (entry) => (goesWith(entry) ? (named(entry.dish, /fries/i) ? 2 : 0) : null) }
  const drink: Slot = {
    roles: ['drink'],
    fit: ({ dish }) => {
      if (combo && named(dish, /fountain/i)) return null
      // Ayran is what goes with grilled meat and heat; lemonade with the rest.
      const hearty = named(item, RED_MEAT) || item.tags.includes('spicy')
      if (named(dish, /ayran|yogurt/i)) return hearty ? 2 : 0
      if (named(dish, /lemonade/i)) return hearty ? 0 : 2
      return 0
    },
  }
  const dessert: Slot = { roles: ['dessert'] }
  const main: Slot = { roles: ['main'], fit: ({ dish }) => (dish.tags.includes('signature') ? 2 : 0) }

  if (role === 'main') return [starter, second, drink, dessert]
  if (role === 'starter') {
    // A dip wants bread and something to dip; then what it's a starter to.
    const bread: Slot = { roles: ['extra'], fit: ({ dish }) => (named(item, DIP) && named(dish, /pita|bread/i) ? 1 : null) }
    const partner: Slot = {
      roles: ['starter'],
      fit: (entry) => {
        if (words(entry.dish.name).some((word) => mine.has(word)) || (veg && !plant(entry.dish))) return null
        return (named(item, DIP) === named(entry.dish, DIP) ? 0 : 2) - (named(entry.dish, / with /i) ? 2 : 0)
      },
    }
    return [bread, partner, main, drink, dessert]
  }
  if (role === 'dessert') return [drink, { roles: ['dessert'] }, main, starter]
  if (role === 'drink') return [main, main, starter, dessert]
  return [main, main, drink, dessert]
}

export function pairings(item: MenuItemVM, categories: CategoryVM[], count = 4): MenuItemVM[] {
  const all: Entry[] = categories
    .flatMap((category) => category.items.map((dish) => ({ dish, role: roleOf(category.slug), section: category.slug })))
    .map((entry, order) => ({ ...entry, order }))
  // Ordering on: only what can go in the bag.
  const online = all.some(({ dish }) => dish.pickup)
  const pool = all.filter(({ dish }) => dish.id !== item.id && (!online || dish.pickup))
  const role = roleOf(item.category.slug)
  // The client's own choices first, in their order.
  const picked: Entry[] = item.pairIds
    .flatMap((id) => pool.find((entry) => entry.dish.id === id) ?? [])
    .slice(0, count)

  const pick = ({ roles, fit }: Slot) => {
    const scored = pool.flatMap((entry) => {
      if (!roles.includes(entry.role) || picked.includes(entry)) return []
      // Two mains come from two different sections: a sandwich and a platter, not two sandwiches.
      if (entry.role === 'main' && picked.some((p) => p.section === entry.section)) return []
      const fits = fit ? fit(entry) : 0
      if (fits === null) return []
      return [{ entry, score: fits * 4 + (entry.dish.tags.includes('signature') ? 2 : 0) + (entry.dish.image ? 1 : 0) }]
    })
    if (!scored.length) return
    const best = Math.max(...scored.map((s) => s.score))
    const equal = scored.filter((s) => s.score === best)
    picked.push(equal[turn(item.slug + roles[0]) % equal.length]!.entry)
  }

  for (const slot of slots(item, role, SHARED.has(item.category.slug))) {
    if (picked.length >= count) break
    pick(slot)
  }
  // A thin menu (or few dishes linked for ordering): fill up with the favourites.
  for (const fill of ['dessert', 'drink', 'starter', 'main'] as Role[]) {
    if (picked.length >= count) break
    // A main is never the answer to a main.
    if (fill !== 'main' || role !== 'main') pick({ roles: [fill] })
  }
  return picked.map((entry) => entry.dish)
}
