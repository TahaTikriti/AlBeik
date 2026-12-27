'use client'
import { useState, useEffect, useMemo } from 'react'
import type { MenuPageData } from '@/lib/data/types'
import {stage} from '@/lib/analytics'
import { ui } from '../ui/classes'
import { useOptionalBag } from '../order/bag/BagProvider'
import { lastOrder, refreshOrder } from '../order/bag/repeat'
import { loadProducts, useProducts } from '../order/bag/products'
import { CategoryNav } from './CategoryNav'
import { MenuSection } from './MenuSection'
import { filterMenu } from './menuFilter'

import { Favorites } from './Favorite'
const savedKey = 'albeik.favorites.v1'
export function MenuBrowser({ categories, showCatering }: MenuPageData & { showCatering: boolean }) {
  const bag = useOptionalBag()
  const { products, status } = useProducts()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [saved, setSaved] = useState<string[]>([])
  const [previous, setPrevious] = useState<ReturnType<typeof lastOrder>>([])
  const [message, setMessage] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => {
      stage('menu')
      setPrevious(lastOrder())
      try {
        const slugs = JSON.parse(localStorage.getItem(savedKey) ?? '[]')
        if (Array.isArray(slugs)) setSaved(slugs.filter((s) => typeof s === 'string'))
      } catch {}
    }, 0)
    return () => clearTimeout(timer)
  }, [])
  function toggle(slug: string) {
    const next = saved.includes(slug) ? saved.filter((s) => s !== slug) : [...saved, slug]
    setSaved(next)
    try {
      localStorage.setItem(savedKey, JSON.stringify(next))
    } catch {
      setMessage('Favorites are only available during this visit.')
    }
  }
  const visible = useMemo(
    () => filterMenu(categories, query, filter, saved),
    [categories, query, filter, saved],
  )
  async function repeat() {
    if (!bag || bag.count) return
    if (status !== 'ready') {
      await loadProducts()
      setMessage('Check availability, then tap Order again.')
      return
    }
    const { current, removed } = refreshOrder(previous, products)
    if (removed.length) {
      setMessage(
        'Unavailable or changed: ' + removed.join(', ') + '. Choose replacements from the menu.',
      )
      return
    }
    bag.dispatch({ type: 'replace', lines: current })
    bag.openBag()
  }
  return (
    <Favorites value={{ saved, toggle }}>
      <div className={ui.container + ' grid gap-3 py-1 md:py-3'}>
        {/* On phones search and filters share one row that scrolls sideways, so the dishes stay high on the page. */}
        <div className="-mx-gutter flex items-center gap-2 overflow-x-auto px-gutter py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          <input
            className="min-h-tap w-44 shrink-0 rounded-control border border-white/30 bg-charcoal px-4 text-base text-white md:w-full"
            type="search"
            aria-label="Search the menu"
            placeholder="Search dishes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {['favorites', 'vegetarian', 'vegan', 'spicy', ...(bag?.online ? ['pickup'] : [])].map(
            (key) => (
              <button
                key={key}
                aria-pressed={filter === key}
                type="button"
                className={`btn min-h-11 shrink-0 px-4 ${filter === key ? 'btn-red' : 'btn-ghost'}`}
                onClick={() => setFilter(filter === key ? '' : key)}
              >
                {key === 'pickup' ? 'Pickup menu' : key}
              </button>
            ),
          )}
          {bag?.ready && bag.online && !bag.count && previous.length > 0 ? (
            <button type="button" onClick={repeat} className="btn btn-red min-h-11 shrink-0 px-4">
              Order again · {previous.length} {previous.length === 1 ? 'dish' : 'dishes'}
            </button>
          ) : null}
        </div>
        {filter && (
          <p className="text-small text-ink-muted">
            {filter === 'favorites'
              ? 'Saved on this device.'
              : filter === 'pickup'
                ? 'Stock is confirmed when you order.'
                : 'Dietary tags are provided by the restaurant. For allergies, call before ordering.'}
          </p>
        )}
        {message && <p role="status">{message}</p>}
        {(query || filter) && (
          <p role="status">
            {visible.length
              ? visible.reduce((n, c) => n + c.items.length, 0) + ' matches'
              : filter === 'favorites' && !saved.length
                ? 'Tap Save on a dish to find it here.'
                : 'No matches.'}{' '}
            <button
              type="button"
              className="min-h-11 text-red-text underline"
              onClick={() => {
                setQuery('')
                setFilter('')
              }}
            >
              Clear filters
            </button>
          </p>
        )}
      </div>
      {visible.length > 0 && (
        <>
          <CategoryNav
            key={visible.map((c) => c.slug).join('/')}
            categories={visible.map(({ slug, name }) => ({ slug, name }))}
          />
          <div className={ui.container + ' grid gap-14 pt-5 pb-section md:gap-24 md:pt-12'}>
            {visible.map((category, i) => (
              <MenuSection showCatering={showCatering} key={category.id} category={category} preloadFirst={i === 0} />
            ))}
          </div>
        </>
      )}
    </Favorites>
  )
}
