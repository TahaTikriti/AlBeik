/**
 * Matching the site's dishes to Clover items by name, so the owner doesn't
 * paste 59 item IDs by hand. "<Dish> Combo" becomes the dish's Combo option.
 */

export type CloverItem = { id: string; name: string; price: number }
type Option = { label: string; cloverItemId: string }

export function normalizeName(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/^the /, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "Sandwich" for a sandwich sold beside its combo; "Regular" otherwise. */
export function baseLabel(dishName: string, hasCombo: boolean) {
  if (!hasCombo) return 'Regular'
  const last = normalizeName(dishName).split(' ').at(-1) ?? ''
  return ['sandwich', 'burger', 'wrap', 'shawarma'].includes(last)
    ? last[0]!.toUpperCase() + last.slice(1)
    : 'Regular'
}

/**
 * Dishes the shop's Clover names differently (Clover's spelling is what the
 * kitchen ticket prints, so it stays), or sells as two items: the site name
 * maps to each Clover item, with the option label customers pick. Compared
 * after normalizeName, so case and punctuation don't matter. Combos are a
 * modifier group on the Clover item, so they need no entry here.
 */
const CLOVER_NAMES: Record<string, [label: string, cloverName: string][]> = {
  'baba ghannouj': [['Regular', 'Baba Ghanouj']],
  'batata harra': [['Regular', 'Batata Hara']],
  tabbouleh: [['Regular', 'Taboule']],
  veggies: [['Regular', 'Extra Veggies']],
  'albeik charbroiled shrimp 12 pieces': [['Regular', 'Al Beik Charboiled Shrimp (12 pcs)']],
  'grilled halloumi platter': [['Regular', 'Halloumi Platter (5pcs)']],
  'charbroiled wings 6 pieces': [
    ['6 pieces', 'Charboiled Wings (6pcs)'],
    ['12 pieces', 'Charbroiled Wings (12 pcs)'],
  ],
  'maali sandwich': [['Sandwich', "Al Beik Ma'ali sandwich"]],
  'kabab or kabab orfali sandwich': [
    ['Kabab', 'Kabab sandwich'],
    ['Kabab Orfali', 'Kabab Orfali sandwich'],
  ],
  gyro: [['Sandwich', 'Gyro Sandwich']],
  'fries sandwich': [['Sandwich', 'Al Beik Fries sandwich (Batata Sandwich)']],
  'chicken shawarma box for 2': [['Regular', 'Chicken Shawarma Box (For 2 People)']],
  'chicken shawarma feast for 4': [['Regular', 'Chicken Shawarma Feast (For 4 People)']],
  'beef shawarma box for 2': [['Regular', 'Beef Shawarma Box (For 2 People)']],
  'beef shawarma feast for 4': [['Regular', 'Beef Shawarma Feast (For 4 People)']],
  'family grill feast 4 5 people': [['Regular', 'Family Grill Feast']],
  'half family grill feast 2 3 people': [['Regular', 'Half Family Grilled Feast']],
  'vegan platter': [['Regular', 'Veggie Platter - vegan platter']],
  'rib eye grill platter': [['Regular', 'Rib eye Platter 3 skewers']],
  'lamb chops platter 6 pieces': [['Regular', 'Lamb chops platter']],
  'extra rib eye or shrimp': [
    ['Rib-eye', 'Extra Rib eye'],
    ['Shrimp', 'Extra Shrimp'],
  ],
  lemonade: [['Regular', 'Lebanese Lemonade']],
  ayran: [['Regular', 'Yogurt Ayran']],
  'rice pudding': [['Regular', 'Lebanese Rice Pudding']],
  tiramisu: [['Regular', 'Tiramissu']],
  'pistachio cheesecake': [['Regular', 'Pistachio cheese cake']],
}

/**
 * A dish's Clover items, each with the label customers pick: the shop's own
 * names from CLOVER_NAMES, else the item named like the dish plus any
 * "<Dish> Combo" item. Items Clover doesn't have are left out.
 */
export function cloverOptionsFor<T>(dishName: string, find: (key: string) => T | undefined) {
  const key = normalizeName(dishName)
  const named = CLOVER_NAMES[key]
  if (named)
    return named.flatMap(([label, cloverName]) => {
      const item = find(normalizeName(cloverName))
      return item ? [{ label, item }] : []
    })
  const base = find(key)
  if (!base) return []
  const combo = find(key + ' combo')
  return [
    { label: baseLabel(dishName, Boolean(combo)), item: base },
    ...(combo ? [{ label: 'Combo', item: combo }] : []),
  ]
}

export function matchDishes(
  dishes: { id: number; name: string; hasLinks: boolean }[],
  items: CloverItem[],
) {
  const byName = new Map(items.map((item) => [normalizeName(item.name), item]))
  const linked: { dishId: number; options: (Option & { priceCents: number })[] }[] = []
  const unmatched: string[] = []
  for (const dish of dishes) {
    if (dish.hasLinks) continue
    const found = cloverOptionsFor(dish.name, (key) => byName.get(key))
    if (!found.length) {
      unmatched.push(dish.name)
      continue
    }
    linked.push({
      dishId: dish.id,
      options: found.map(({ label, item }) => ({ label, cloverItemId: item.id, priceCents: item.price })),
    })
  }
  return { linked, unmatched }
}

/** The site's display prices from Clover: the first option's and the Combo's, in dollars. */
export function pricesFromClover(options: Option[], items: Map<string, CloverItem>) {
  const prices: { price?: number; comboPrice?: number } = {}
  const combo = options.find((o) => /combo/i.test(o.label))
  const base = options.find((o) => o !== combo)
  const baseItem = base && items.get(base.cloverItemId)
  const comboItem = combo && items.get(combo.cloverItemId)
  if (baseItem) prices.price = baseItem.price / 100
  if (comboItem) prices.comboPrice = comboItem.price / 100
  return prices
}
