import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { getCateringPageData, getSite, getPageMetadata } from '@/lib/data'
import { cateringJsonLd } from '@/lib/seo'
import { JsonLd } from '@/lib/seo/JsonLd'
import { CateringView } from '@/views/CateringView'

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata(await getSite(), 'catering')
}

export default async function CateringPage() {
  const site = await getSite()
  if (!site.showCatering) redirect('/menu')
  const data = await getCateringPageData()
  return (
    <>
      <CateringView {...data} location={site.locations[0] ?? null} />
      {data.sections.length > 0 && <JsonLd data={cateringJsonLd(site, data)} />}
    </>
  )
}
