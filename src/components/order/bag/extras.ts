import type { CardOption, CardProduct } from '@/lib/pickup-card/types'

import type { BagLine } from './bag'

export type Extra = { product: CardProduct; option: CardOption }

// What rounds off an order, in the order it's offered. Section slugs, as in pairings.ts.
const ROUNDS = ['drinks', 'sides-worth-sharing', 'something-sweet'] as const

/**
 * "Add to your order" in the bag: a drink, a side and a dessert the bag
 * doesn't have yet, each added with one tap (so only dishes with nothing to
 * choose). A combo already has fries and a fountain drink, so neither is
 * offered beside one. Nothing until the bag holds an actual dish.
 */
export function suggestExtras(lines: BagLine[], products: ReadonlyMap<string, CardProduct>, count = 3): Extra[] {
  const sections = new Set(lines.map((line) => products.get(line.slug)?.section))
  const rounds: readonly string[] = ROUNDS
  if (![...sections].some((section) => section && !rounds.includes(section) && section !== 'add-ons')) return []
  const inBag = new Set(lines.map((line) => line.slug))
  const combo = lines.some((line) => /combo|fries/i.test([line.label, ...line.modifierNames].join(' ')))
  const offers = (section: string): Extra[] =>
    [...products.values()].flatMap((product) => {
      if (product.section !== section || inBag.has(product.slug)) return []
      if (combo && /fountain|fries/i.test(product.name)) return []
      const option = product.options.find((o) => o.available)
      return option && option.groups.every((group) => group.min === 0) ? [{ product, option }] : []
    })
  const byRound = ROUNDS.map((section) => (sections.has(section) ? [] : offers(section)))
  // Fries are the side people add; the rest keep the menu's order.
  byRound[1]!.sort((a, b) => Number(/fries/i.test(b.product.name)) - Number(/fries/i.test(a.product.name)))
  const picked: Extra[] = []
  // One from each round the bag lacks, then seconds, until there are enough.
  for (let depth = 0; picked.length < count && byRound.some((round) => round.length > depth); depth++)
    for (const round of byRound) if (round[depth] && picked.length < count) picked.push(round[depth]!)
  return picked
}
