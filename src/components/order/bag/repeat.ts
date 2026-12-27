import { restoreBag, type BagLine } from './bag'
import { firstMissing, unitPrice } from './choices'
import type { CardOption, CardProduct } from '@/lib/pickup-card/types'

export function restoreChoices(option: CardOption, ids: string[]) {
  return Object.fromEntries(
    option.groups.map((group) => [
      group.id,
      group.modifiers.filter((m) => ids.includes(m.id)).map((m) => m.id),
    ]),
  )
}
export function refreshOrder(lines: BagLine[], products: ReadonlyMap<string, CardProduct>) {
  const removed: string[] = []
  const current = lines.flatMap((line) => {
    const product = products.get(line.slug)
    const option = product?.options.find((o) => o.id === line.optionId && o.available)
    if (product && option && line.quantity <= (option.stockLimit ?? 20)) {
      const picks = restoreChoices(option, line.modifierIds)
      if (
        !firstMissing(option, picks) &&
        Object.values(picks).flat().length === line.modifierIds.length &&
        option.groups.every((g) => g.max === null || picks[g.id]!.length <= g.max)
      ) {
        return [
          {
            ...line,
            name: product.name,
            label: option.label,
            unitCents: unitPrice(option, picks),
            modifierNames: option.groups.flatMap((g) =>
              g.modifiers.filter((m) => line.modifierIds.includes(m.id)).map((m) => m.name),
            ),
          },
        ]
      }
    }
    removed.push(line.name)
    return []
  })
  return { current, removed }
}
const key = 'albeik.lastBag.v1'
const pending = 'albeik.submittedBag.v1'
export function rememberAttempt(id: string, lines: BagLine[]) {
  try {
    sessionStorage.setItem(pending, JSON.stringify({ id, lines }))
  } catch {}
}
export function rememberPaid(id: string | null) {
  try {
    const data = JSON.parse(sessionStorage.getItem(pending) ?? 'null')
    if (id && data?.id === id) {
      localStorage.setItem(key, JSON.stringify(data.lines))
      sessionStorage.removeItem(pending)
    }
  } catch {}
}
export function lastOrder() {
  try {
    return restoreBag(localStorage.getItem(key))
  } catch {
    return []
  }
}
