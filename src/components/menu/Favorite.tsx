'use client'
import { createContext, useContext } from 'react'
import { useOptionalBag } from '../order/bag/BagProvider'
import { useProducts } from '../order/bag/products'
export const Favorites = createContext<{ saved: string[]; toggle: (slug: string) => void } | null>(
  null,
)

export function Favorite({ slug, name, linked }: { slug: string; name: string; linked: boolean }) {
  const context = useContext(Favorites)
  const bag = useOptionalBag()
  const { products, status } = useProducts()
  if (!context) return null
  const selected = context.saved.includes(slug)
  const product = products.get(slug)
  return (
    <div className="flex items-center justify-between gap-2">
      <button
        type="button"
        className="relative z-10 inline-flex min-h-11 items-center gap-1 text-small hover:text-red-text"
        aria-label={'Favorite ' + name}
        aria-pressed={selected}
        onClick={() => context.toggle(slug)}
      >
        <svg
          aria-hidden
          width="18"
          height="18"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          fill={selected ? 'currentColor' : 'none'}
          className={selected ? 'text-red-text' : ''}
        >
          <path d="M12 21 3 12C-3 4 7 0 12 6c5-6 15-2 9 6Z" />
        </svg>
        {selected ? 'Saved' : 'Save'}
      </button>
      {bag?.online && !linked ? (
        <span className="text-small text-ink-muted">App orders only · unavailable for pickup</span>
      ) : bag?.online && status === 'ready' && !product?.options.some((o) => o.available) ? (
        <span className="text-small text-red-text">Sold out for pickup</span>
      ) : null}
    </div>
  )
}
