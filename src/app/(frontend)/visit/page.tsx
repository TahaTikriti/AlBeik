import type { Metadata } from 'next'

import { getLocationPageData, getSite, getPageMetadata } from '@/lib/data'
import { LocationView } from '@/views/LocationView'

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata(await getSite(), 'visit')
}

export default async function LocationPage() {
  const [site, data] = await Promise.all([getSite(), getLocationPageData()])
  return <LocationView {...data} orderLinks={site.storeOrderLinks} />
}
