import type { Metadata } from 'next'

import { getMenuPageData, getSite, getPageMetadata } from '@/lib/data'
import { loadOptions } from '@/lib/data/draft'
import { menuJsonLd } from '@/lib/seo'
import { JsonLd } from '@/lib/seo/JsonLd'
import { MenuView } from '@/views/MenuView'

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata(await getSite(), 'menu')
}

export default async function MenuPage() {
  const opts = await loadOptions()
  const [site, data] = await Promise.all([getSite(), getMenuPageData(opts)])
  return (
    <>
      <MenuView {...data} showCatering={site.showCatering} location={site.locations[0] ?? null} />
      <JsonLd data={menuJsonLd(site, data.categories)} />
    </>
  )
}
