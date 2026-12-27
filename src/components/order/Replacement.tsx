'use client'
import { useEffect } from 'react'
import Link from 'next/link'
import { useBag } from './bag/BagProvider'
import { loadProducts, useProducts } from './bag/products'

export function Replacement({ removed }: { removed: { name: string; slug: string }[] }) {
  const { products } = useProducts()
  const { openAdd, lines } = useBag()
  useEffect(() => {
    void loadProducts()
  }, [])
  const sections = new Set(removed.map((d) => products.get(d.slug)?.section).filter(Boolean))
  const alternative = [...products.values()].find(
    (p) =>
      sections.has(p.section) &&
      !removed.some((d) => d.slug === p.slug) &&
      !lines.some((l) => l.slug === p.slug) &&
      p.options.some((o) => o.available),
  )
  return (
    <div role="status" className="grid gap-2 text-small text-ink-muted">
      <p>Removed because unavailable · {removed.map((d) => d.name).join(', ')}</p>
      {alternative ? (
        <button
          className="btn btn-ghost min-h-11 justify-self-start px-4"
          type="button"
          onClick={() => openAdd(alternative)}
        >
          Try {alternative.name}
        </button>
      ) : (
        <Link className="text-red-text underline" href="/menu">
          Find a replacement
        </Link>
      )}
    </div>
  )
}
