import Link from 'next/link'

import type { SiteVM } from '@/lib/data/types'
import { copy } from '@/theme/copy'
import { Logo } from '@/theme/motifs'

import { BagLink } from '../order/bag/BagBar'
import { OrderMenu } from '../order/OrderMenu'
import { Emphasis } from '../ui/Emphasis'
import { ui } from '../ui/classes'
import { NavLinks } from './NavLinks'

/** White, so the original logo sits on white as in the brand guidelines. */
export function Header({ site }: { site: SiteVM }) {
  return (
    <header
      data-theme="light"
      className="sticky top-0 z-(--z-header) h-header border-b border-line"
      // Holds still above the page during page changes (brand.css).
      style={{ viewTransitionName: 'site-header' }}
    >
      <div className={`${ui.container} flex h-full items-center gap-3`}>
        <Link
          href="/"
          aria-label={`${site.name}, home`}
          className="group inline-flex min-h-tap min-w-11 shrink-0 items-center"
        >
          <Logo />
        </Link>
        {/* The client's slogan beside the logo, where there's room for it (the
            footer carries it on phones). */}
        <p className="hidden border-s border-line ps-3 font-display text-[0.95rem] leading-[1.05] tracking-[0.04em] uppercase lg:block">
          {copy.footer.tagline.split(/(?<=\.)\s+/).map((sentence) => (
            <span key={sentence} className="block">
              <Emphasis text={sentence} />
            </span>
          ))}
        </p>
        <nav aria-label={copy.nav.label} className="ms-auto">
          <NavLinks showCatering={site.showCatering} />
        </nav>
        {/* "Order now" unfolds both journeys (phones have them in the bottom bar). */}
        <div className="hidden items-center gap-2 md:flex">
          <BagLink />
          <OrderMenu links={site.storeOrderLinks} />
        </div>
      </div>
      {/* A fuse burning along the header's edge as the page scrolls (brand.css). */}
      <span className="fuse" aria-hidden />
    </header>
  )
}
