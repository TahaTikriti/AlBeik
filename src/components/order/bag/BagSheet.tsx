'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

import { MAX_ITEM_QUANTITY } from '@/lib/pickup-card/types'
import { formatPrice } from '@/lib/text'
import { copy } from '@/theme/copy'
import { Mustache } from '@/theme/motifs'

import { useBag } from './BagProvider'
import { OpeningNotice } from '../OpeningNotice'
import { type CheckoutError, checkoutPath, prefetchQuote } from './checkoutClient'
import { suggestExtras } from './extras'
import { loadProducts, useProducts } from './products'
import { Stepper } from './Stepper'

const money = (cents: number) => formatPrice(cents / 100)

/**
 * The bag, over whatever page you're on: what's in it, quantities, the
 * subtotal, and one button to the checkout. "Add more" just closes it on the
 * menu, so browsing never loses your place.
 */
export default function BagSheet({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const pathname = usePathname()
  const { lines, count, subtotalCents, dispatch, openAdd, prepMinutes } = useBag()

  const { products } = useProducts()
  const extras = suggestExtras(lines, products)

  useEffect(() => {
    dialog.current?.showModal()
    void loadProducts()
  }, [])
  // Price the bag while it's on screen, so the checkout opens with its total:
  // at once when it opens, then a beat after each change (a run of +/- taps is one request).
  const priced = useRef(false)
  const [closed, setClosed] = useState<CheckoutError | null | undefined>(undefined)
  const [quotedPrep, setQuotedPrep] = useState(prepMinutes)
  const [refresh, setRefresh] = useState(0)
  const recheck = useCallback(() => setRefresh((n) => n + 1), [])
  useEffect(() => {
    if (!lines.length) return
    let active = true
    const timer = setTimeout(
      () => {
        prefetchQuote(lines)?.then(
          (quote) => {
            if (!active) return
            if (
              quote &&
              typeof quote === 'object' &&
              'prepMinutes' in quote &&
              typeof quote.prepMinutes === 'number'
            ) {
              setQuotedPrep(quote.prepMinutes)
            }
            setClosed(null)
          },
          (error: CheckoutError) => {
            if (active) setClosed(error.code === 'closed' ? error : null)
          },
        )
      },
      priced.current ? 600 : 0,
    )
    priced.current = true
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [lines, refresh])

  const close = () => dialog.current?.close()
  const onMenu = pathname === '/menu' || pathname.startsWith('/menu/')

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="sheet drawer fixed inset-x-0 top-auto bottom-0 m-0 max-h-[88dvh] w-full max-w-none flex-col overflow-hidden rounded-t-sheet bg-charcoal p-0 text-white shadow-sheet outline-none open:flex md:inset-y-0 md:start-auto md:end-0 md:h-dvh md:max-h-none md:w-[26rem] md:rounded-none md:rounded-s-sheet"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-gutter pt-5 pb-4">
        <div className="grid gap-0.5">
          <h2
            id={titleId}
            className="font-display text-[1.6rem] leading-none uppercase tracking-[0.03em]"
          >
            {copy.bag.drawerTitle}
          </h2>
          {lines.length && closed ? (
            <OpeningNotice error={closed} onOpen={recheck} />
          ) : (
            <p className="text-small text-ink-muted">
              {closed === undefined ? copy.checkout.checkingHours : copy.bag.drawerLine(quotedPrep)}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={close}
          aria-label={copy.order.close}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-black/60 hover:bg-black"
        >
          <svg aria-hidden viewBox="0 0 14 14" className="size-3.5">
            <path
              d="M1 1l12 12M13 1L1 13"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </header>

      {lines.length ? (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <ul className="divide-y divide-white/10 px-gutter">
              {lines.map((line, index) => {
                const parts = [
                  line.label !== 'Regular' ? line.label : '',
                  ...line.modifierNames,
                ].filter(Boolean)
                return (
                  <li
                    key={index + '-' + line.optionId + line.modifierIds.join()}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">{line.name}</p>
                      {parts.length ? (
                        <p className="text-small text-ink-muted">
                          {copy.checkout.lineOptions(parts)}
                        </p>
                      ) : null}
                    </div>
                    <span className="tabular-nums">{money(line.unitCents * line.quantity)}</span>
                    <div className="col-span-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        aria-label={'Edit ' + line.name}
                        className="label min-h-11 text-red-text"
                        onClick={() =>
                          openAdd({ name: line.name, slug: line.slug, edit: { index, line } })
                        }
                      >
                        Edit
                      </button>
                      <Stepper
                        size="sm"
                        value={line.quantity}
                        min={0}
                        max={MAX_ITEM_QUANTITY}
                        removeLabel={copy.bag.remove(line.name)}
                        onChange={(quantity) => dispatch({ type: 'quantity', index, quantity })}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
            {extras.length ? (
              // A drink, a side, a dessert the bag lacks: one tap each, no sheet.
              <section
                aria-labelledby={titleId + '-extras'}
                className="grid gap-2.5 border-t border-white/10 py-4"
              >
                <h3
                  id={titleId + '-extras'}
                  className="label px-gutter text-[0.7rem] text-ink-muted"
                >
                  {copy.bag.extras}
                </h3>
                <ul className="flex gap-2 overflow-x-auto px-gutter [scrollbar-width:none]">
                  {extras.map(({ product, option }) => (
                    <li key={product.slug} className="shrink-0">
                      <button
                        type="button"
                        aria-label={copy.bag.extraFor(product.name, money(option.priceCents))}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 py-1.5 ps-3 pe-4 text-small font-semibold transition-colors hover:border-white active:bg-white/10"
                        onClick={() =>
                          dispatch({
                            type: 'add',
                            line: {
                              optionId: option.id,
                              modifierIds: [],
                              modifierNames: [],
                              quantity: 1,
                              slug: product.slug,
                              name: product.name,
                              label: option.label,
                              unitCents: option.priceCents,
                            },
                          })
                        }
                      >
                        <span
                          aria-hidden
                          className="grid size-6 place-items-center rounded-full bg-red text-base leading-none"
                        >
                          +
                        </span>
                        {product.name}
                        <span className="font-normal text-ink-muted tabular-nums">
                          {money(option.priceCents)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
          <footer className="grid gap-3 border-t border-white/10 px-gutter pt-4 pb-[calc(1rem+var(--safe-bottom))]">
            <div className="flex items-baseline justify-between">
              <span className="text-small text-ink-muted">{copy.bag.subtotalLine(count)}</span>
              <span className="font-display text-2xl tabular-nums">{money(subtotalCents)}</span>
            </div>
            <Link
              href={checkoutPath}
              onClick={close}
              onPointerDown={() => prefetchQuote(lines)}
              className="btn btn-red min-h-14 w-full text-lg"
            >
              {closed ? copy.checkout.checkHours : copy.bag.checkout}
            </Link>
            {onMenu ? (
              <button
                type="button"
                onClick={close}
                className="min-h-11 w-full text-small font-semibold text-ink-muted underline underline-offset-4 hover:text-white"
              >
                {copy.bag.addMore}
              </button>
            ) : (
              <Link
                href="/menu"
                onClick={close}
                className="min-h-11 w-full text-small font-semibold text-ink-muted underline underline-offset-4 hover:text-white"
              >
                {copy.bag.addMore}
              </Link>
            )}
          </footer>
        </>
      ) : (
        <div className="grid justify-items-center gap-4 px-gutter py-12 text-center">
          <Mustache className="h-6 w-auto text-red" />
          <p className="text-lg">{copy.bag.empty}</p>
          {onMenu ? (
            <button type="button" onClick={close} className="btn btn-red min-h-12 px-6">
              {copy.bag.emptyCta}
            </button>
          ) : (
            <Link href="/menu" onClick={close} className="btn btn-red min-h-12 px-6">
              {copy.bag.emptyCta}
            </Link>
          )}
        </div>
      )}
    </dialog>
  )
}
