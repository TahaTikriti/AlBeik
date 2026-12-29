import type { Metadata } from 'next'

import { getAboutPageData, getSite, getPageMetadata } from '@/lib/data'
import { AboutView } from '@/views/AboutView'

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata(await getSite(), 'story')
}

export default async function AboutPage() {
  return <AboutView {...await getAboutPageData()} />
}
