import type { CategoryVM } from '@/lib/data/types'
function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/sh[ae]w[ae]rma/g, 'shawarma')
    .replace(/taboul(eh?|i)/g, 'tabbouleh')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
export function filterMenu(
  categories: CategoryVM[],
  query: string,
  filter: string,
  saved: string[],
) {
  const words = normalize(query).split(' ')
  return categories.flatMap((category) => {
    const items = category.items.filter((item) => {
      if (
        filter === 'favorites'
          ? !saved.includes(item.slug)
          : filter === 'pickup'
            ? !item.pickup
            : filter &&
              !item.tags.some((t) => t === filter || (t === 'vegan' && filter === 'vegetarian'))
      )
        return false
      const text = normalize([item.name, item.description, category.name, ...item.tags].join(' '))
      return words.every((word) => text.includes(word))
    })
    return items.length ? [{ ...category, items }] : []
  })
}
