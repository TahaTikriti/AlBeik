import Link from 'next/link'

import { CategoryNav } from '@/components/menu/CategoryNav'
import { CateringCallBar } from '@/components/shell/StickyOrderBar'
import { Img } from '@/components/ui/Img'
import { PunchLine } from '@/components/ui/PunchLine'
import { ui } from '@/components/ui/classes'
import { trackOnClick } from '@/lib/analytics'
import type { CateringPageData, LocationVM } from '@/lib/data/types'
import { formatPrice } from '@/lib/text'
import { copy } from '@/theme/copy'
import { Leaf, Smoke } from '@/theme/motifs'

type Props = CateringPageData & { location: LocationVM | null }

/**
 * The catering menu as a price list: trays, boxes and buffets by section,
 * with the section chips from the menu page. Ordering is by phone or email,
 * catering's own and not the ordering line, offered at the top, the end and
 * (phones) in the bottom bar, which replaces Delivery and Pickup here: those
 * order from the everyday menu. Until the client shares catering's own
 * phone, the restaurant's stands in.
 */
export function CateringView({ intro, leadTime, sections, terms, contact, location }: Props) {
  const phone = contact.phone ?? location?.phone
  const phoneHref = contact.phoneHref ?? location?.phoneHref
  const reachUs = (
    <>
      {phone && phoneHref ? (
        <a
          href={phoneHref}
          className="btn btn-red"
          {...trackOnClick('call_click', { placement: 'catering' })}
        >
          {copy.catering.call(phone)}
        </a>
      ) : null}
      {contact.email ? (
        <a
          href={`mailto:${contact.email}`}
          className="btn btn-ghost wrap-anywhere normal-case"
          {...trackOnClick('email_click', { placement: 'catering' })}
        >
          {copy.catering.email(contact.email)}
        </a>
      ) : null}
    </>
  )

  return (
    <>
      <header className="grain fade-floor relative overflow-hidden">
        <Smoke />
        <div className={`${ui.container} relative z-10 grid gap-6 pt-12 pb-10 md:pt-20`}>
          <div className="grid gap-3">
            <p className="label text-red-text">{copy.catering.eyebrow}</p>
            <h1 className="text-display-1 max-w-[14ch]">
              <PunchLine text={copy.catering.heading} />
            </h1>
          </div>
          {intro && <p className="max-w-[44ch] text-xl leading-snug wrap-anywhere">{intro}</p>}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {reachUs}
            {leadTime && <p className="text-ink-muted">{leadTime}</p>}
          </div>
          <Link
            href="/menu"
            className="inline-flex min-h-tap items-center justify-self-start text-ink-muted underline underline-offset-4 hover:text-red-text"
          >
            {copy.catering.menuLink}
          </Link>
        </div>
      </header>

      {/* Chips use the part before the colon: "Lebanese Feast", not the whole title. */}
      {sections.length === 0 ? (
        <p className={ui.container}>Contact us for current catering options and prices.</p>
      ) : (
        <CategoryNav
          label={copy.catering.sectionsLabel}
          categories={sections.map((s) => ({
            slug: s.slug,
            name: s.title.split(':')[0]?.trim() || s.title,
          }))}
        />
      )}

      <div className={`${ui.container} grid gap-16 pt-8 pb-section md:gap-20 md:pt-12`}>
        {sections.map((section) => (
          <section
            key={section.slug}
            id={section.slug}
            data-anchor
            aria-labelledby={`${section.slug}-heading`}
            className="grid gap-3"
          >
            <header className="draw-rule border-b-2 border-red pb-3">
              <h2 id={`${section.slug}-heading`} className="text-display-2 wrap-break-word">
                {section.title}
              </h2>
            </header>
            {section.note ? (
              <p className="max-w-[60ch] wrap-anywhere text-ink-muted">{section.note}</p>
            ) : null}
            <ul className="grid md:grid-cols-2 md:gap-x-10">
              {section.items.map((item, index) => (
                <li
                  key={index}
                  className="flex min-w-0 items-start gap-4 border-b border-line py-5"
                >
                  {item.image && (
                    <Img
                      image={item.image}
                      sizes="(min-width: 768px) 96px, 72px"
                      className="size-18 shrink-0 rounded-card object-cover md:size-24"
                    />
                  )}
                  <div className="grid min-w-0 flex-1 gap-2 wrap-anywhere">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <h3 className="min-w-0 flex-auto text-[clamp(1.3rem,0.7rem+3vw,1.6rem)] leading-[1.05] normal-case">
                        {item.name}
                      </h3>
                      <p className="shrink-0 text-end font-display text-xl whitespace-nowrap">
                        {formatPrice(item.price)}
                        {item.unit ? (
                          <span className="block text-[0.7rem] tracking-[0.08em] text-ink-muted uppercase">
                            {item.unit}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    {item.serving && (
                      <span className="text-small text-ink-muted">{item.serving}</span>
                    )}
                    {item.tag ? (
                      <span className={`${ui.tag} gap-1.5 justify-self-start text-green`}>
                        <Leaf className="size-[1.3em]" />
                        {copy.catering.tags[item.tag]}
                      </span>
                    ) : null}
                    {item.description ? (
                      <p className="max-w-[52ch] text-small text-ink-muted">{item.description}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section
          aria-labelledby="catering-order-heading"
          className="grid gap-6 rounded-card bg-surface-raised p-6 md:p-10"
        >
          <h2 id="catering-order-heading" className="text-display-2">
            {copy.catering.howTo}
          </h2>
          {terms.length > 0 && (
            <ul className="grid max-w-[60ch] list-disc gap-2 ps-5 text-lg">
              {terms.map((term, i) => (
                <li key={i} className="wrap-anywhere">
                  {term}
                </li>
              ))}
            </ul>
          )}
          {location?.addressLines.length ? (
            <address className="grid not-italic">
              <span className="label text-red-text">{copy.location.address}</span>
              {location.addressLines.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </address>
          ) : null}
          <div className="flex flex-wrap gap-3">{reachUs}</div>
        </section>
      </div>
      {phone && phoneHref ? <CateringCallBar phone={phone} phoneHref={phoneHref} /> : null}
    </>
  )
}
