'use client'

import {
  createContext,
  type Dispatch,
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react'

import { track } from '@/lib/analytics'

import type { AddItem } from './AddSheet'
import { BAG_STORAGE_KEY, type BagAction, type BagLine, bagCount, bagReducer, bagSubtotal, restoreBag } from './bag'

type Bag = {
  lines: BagLine[]
  count: number
  subtotalCents: number
  /** False until the saved bag has been read (avoids a flash of "empty"). */
  ready: boolean
  dispatch: Dispatch<BagAction>
  /** For "call us" when ordering online fails. */
  contact: Contact
  /** Online pickup is on: pickup is ordered on this site, not in an app. */
  online: boolean
  prepMinutes: number
  /** Opens the bag over the current page. */
  openBag: () => void
  /** Opens a dish's Add sheet (options, sides, extras); `done(true)` when it went into the bag. */
  openAdd: (item: AddItem, done?: (added: boolean) => void) => void
  /** A short confirmation over the page ("Hummus added to your bag"). */
  notify: (text: string) => void
}

type Contact = { phone: string | null; phoneHref: string | null }

const BagContext = createContext<Bag | null>(null)

const importBagSheet = () => import('./BagSheet')
const BagSheet = lazy(importBagSheet)
// The Add sheet's code loads once the page is idle (or on the first touch), not with the menu.
export const importAddSheet = () => import('./AddSheet')
const AddSheet = lazy(importAddSheet)

/** The pickup bag, kept in this browser so it survives a reload or a closed tab. */
export function BagProvider({
  children,
  contact,
  online,
  prepMinutes,
  cardSdkUrl = null,
}: {
  children: ReactNode
  contact: Contact
  online: boolean
  prepMinutes: number
  /** The checkout's card form script (Clover), warmed up once the bag has something in it. */
  cardSdkUrl?: string | null
}) {
  const [bagOpen, setBagOpen] = useState(false)
  const openBag = useCallback(() => setBagOpen(true), [])
  // One Add sheet for the whole site: a card, a row, a dish page or a bar opens it.
  const [adding, setAdding] = useState<{ item: AddItem; done?: (added: boolean) => void } | null>(null)
  const openAdd = useCallback<Bag['openAdd']>((item, done) => setAdding({ item, done }), [])
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const notify = useCallback((text: string) => setToast({ id: Date.now(), text }), [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 2400)
    return () => clearTimeout(timer)
  }, [toast])
  type Change = { kind: 'add' | 'remove'; line: BagLine }
  type State = { lines: BagLine[]; ready: boolean; change?: Change }
  const [state, dispatch] = useReducer(
    (s: State, action: BagAction | { type: 'restored'; lines: BagLine[] }): State => {
      if (action.type === 'restored') return { lines: action.lines, ready: true }
      const lines = bagReducer(s.lines, action)
      if (action.type === 'add' && bagCount(lines) > bagCount(s.lines)) {
        return { lines, ready: s.ready, change: { kind: 'add', line: action.line } }
      }
      if ((action.type === 'remove' || action.type === 'quantity') && lines.length < s.lines.length) {
        return { lines, ready: s.ready, change: { kind: 'remove', line: s.lines[action.index]! } }
      }
      return { lines, ready: s.ready }
    },
    { lines: [], ready: false },
  )
  // Report committed customer actions, never storage sync, sold-out removals,
  // automatic clears on payment, or rejected adds at the quantity limit.
  useEffect(() => {
    if (!state.change) return
    const { kind, line } = state.change
    if (kind === 'remove') track('bag_remove', { item: line.slug })
    else track('add_to_bag', {
      item: line.slug,
      combo: /combo/i.test([line.label, ...line.modifierNames].join(' ')) ? 'yes' : 'no',
    })
  }, [state.change])
  const loaded = useRef(false)

  useEffect(() => {
    let saved: string | null = null
    try {
      saved = localStorage.getItem(BAG_STORAGE_KEY)
    } catch {
      // Private mode or blocked storage: the bag lives for this page only.
    }
    loaded.current = true
    dispatch({ type: 'restored', lines: restoreBag(saved) })
    // Another tab changed the bag.
    const onStorage = (event: StorageEvent) => {
      if (event.key === BAG_STORAGE_KEY) dispatch({ type: 'restored', lines: restoreBag(event.newValue) })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  useEffect(() => {
    if (!loaded.current || !state.ready) return
    try {
      if (state.lines.length) localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(state.lines))
      else localStorage.removeItem(BAG_STORAGE_KEY)
    } catch {
      // See above.
    }
  }, [state])

  // The bag's code loads in the background once something is in it.
  const hasLines = state.lines.length > 0
  useEffect(() => {
    if (hasLines) void importBagSheet()
  }, [hasLines])
  // And the card form's script starts loading, so the checkout opens with its fields ready sooner.
  useEffect(() => {
    if (!hasLines || !cardSdkUrl || document.querySelector('link[data-card-sdk]')) return
    for (const [rel, href] of [
      ['preconnect', new URL(cardSdkUrl).origin],
      ['preload', cardSdkUrl],
    ] as const) {
      const link = document.createElement('link')
      link.rel = rel
      link.href = href
      if (rel === 'preload') link.as = 'script'
      link.dataset.cardSdk = ''
      document.head.append(link)
    }
  }, [hasLines, cardSdkUrl])

  const value: Bag = {
    lines: state.lines,
    count: bagCount(state.lines),
    subtotalCents: bagSubtotal(state.lines),
    ready: state.ready,
    dispatch: dispatch as Dispatch<BagAction>,
    contact,
    online,
    prepMinutes,
    openBag,
    openAdd,
    notify,
  }
  return (
    <BagContext value={value}>
      {children}
      {bagOpen ? (
        <Suspense fallback={null}>
          <BagSheet onClose={() => setBagOpen(false)} />
        </Suspense>
      ) : null}
      {/* Above the bag bar on phones, so the two read together: added, and here's your bag. */}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+var(--safe-bottom))] z-(--z-sheet) grid justify-items-center px-gutter md:bottom-8"
      >
        {toast ? (
          <p
            key={toast.id}
            className="toast-in inline-flex max-w-full items-center gap-2.5 rounded-full bg-white py-2.5 ps-2.5 pe-5 font-semibold text-black shadow-raised"
          >
            <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-red">
              <svg viewBox="0 0 24 24" className="size-4">
                <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="truncate">{toast.text}</span>
          </p>
        ) : null}
      </div>
      {adding ? (
        <Suspense fallback={null}>
          <AddSheet
            key={adding.item.slug}
            item={adding.item}
            onClose={(added) => {
              setAdding(null)
              adding.done?.(added)
            }}
          />
        </Suspense>
      ) : null}
    </BagContext>
  )
}

/** The bag, or null outside the site shell. */
export function useOptionalBag(): Bag | null {
  return useContext(BagContext)
}

/** True when pickup is ordered on this site (false outside the site shell). */
export function usePickupOnline(): boolean {
  return useContext(BagContext)?.online ?? false
}

export function useBag(): Bag {
  const bag = useContext(BagContext)
  if (!bag) throw new Error('useBag needs a BagProvider')
  return bag
}
