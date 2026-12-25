import '@/styles/globals.css'

import type { Metadata, Viewport } from 'next'
import { draftMode } from 'next/headers'
import type { ReactNode } from 'react'

import { PreviewBanner } from '@/components/shell/PreviewBanner'
import { SiteShell } from '@/components/shell/SiteShell'
import { UmamiScript } from '@/lib/analytics/UmamiScript'
import { environmentBadge } from '@/lib/environment'
import { getSite } from '@/lib/data'
import { LivePreviewListener } from '@/lib/preview/LivePreviewListener'
import { restaurantJsonLd } from '@/lib/seo'
import { JsonLd } from '@/lib/seo/JsonLd'
import { fontClassName } from '@/theme/fonts'
import { theme } from '@/theme/theme'

export const viewport: Viewport = {
  themeColor: theme.themeColor,
  // Lets env(safe-area-inset-*) report real values on notched phones.
  viewportFit: 'cover',
}

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite()
  return {
    metadataBase: new URL(site.url),
    title: { default: site.name, template: `%s | ${site.name}` },
    description: site.seo.description ?? undefined,
  }
}

export default async function FrontendLayout({ children }: { children: ReactNode }) {
  const [site, { isEnabled: isDraft }] = await Promise.all([getSite(), draftMode()])
  return (
    // data-scroll-behavior: smooth scrolling (globals.css) is for the menu's
    // section chips. This tells Next.js to switch it off while changing
    // pages, so a new page opens at its top instead of gliding there.
    <html lang="en" dir="ltr" data-scroll-behavior="smooth" className={fontClassName || undefined}>
      <body>
        {isDraft ? (
          <>
            <PreviewBanner />
            <LivePreviewListener />
          </>
        ) : null}
        <SiteShell site={site}>{children}</SiteShell>
        <JsonLd data={restaurantJsonLd(site)} />
        {!isDraft ? (
          <UmamiScript tag={environmentBadge(site.pickup.mode)?.tone ?? (site.pickup.mode ? 'live' : 'off')} />
        ) : null}
      </body>
    </html>
  )
}
