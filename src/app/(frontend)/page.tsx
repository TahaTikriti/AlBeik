import type { Metadata } from 'next'

import { getHomePageData, getMenuPageData, getSite, getPageMetadata } from '@/lib/data'
import { loadOptions } from '@/lib/data/draft'
import { HomeView } from '@/views/HomeView'

export async function generateMetadata(): Promise<Metadata> {
  return getPageMetadata(await getSite(), 'home')
}

export default async function HomePage() {
  const opts = await loadOptions()
  const [site, data, menu] = await Promise.all([
    getSite(),
    getHomePageData(opts),
    getMenuPageData(opts),
  ])
  const categories = menu.categories.map(({ slug, name, items }) => ({
    slug,
    name,
    count: items.length,
  }))
  return <HomeView {...data} site={site} categories={categories} />
}
