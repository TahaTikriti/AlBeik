import { copy } from '@/theme/copy'
import type { SiteVM } from '@/lib/data/types'
import type { Catering } from '@/payload-types'
import { toImage } from '@/lib/data/mappers'
import { pageMetadata } from './metadata'

export type PageKey = 'home' | 'menu' | 'story' | 'visit' | 'catering'

export function pageDefaults(site: SiteVM, page: PageKey) {
  const { name, locations } = site
  const address = [locations[0]?.streetAddress, locations[0]?.city].filter(Boolean).join(', ')
  const seo = copy.seo
  return {
    home: { path: '/', title: seo.homeTitle(name), description: site.seo.description || '' },
    menu: { path: '/menu', title: seo.menuTitle(name), description: seo.menuDescription(name) },
    story: {
      path: '/our-story',
      title: seo.storyTitle + ' | ' + name,
      description: seo.storyDescription(name),
    },
    visit: {
      path: '/visit',
      title: address ? seo.visitTitle(name, address) : copy.location.title + ' | ' + name,
      description: seo.visitDescription(name),
    },
    catering: {
      path: '/catering',
      title: seo.cateringTitle(name),
      description: seo.cateringDescription(name),
    },
  }[page]
}

export function editedMetadata(site: SiteVM, page: PageKey, fields?: Catering['seo']) {
  const defaults = pageDefaults(site, page)
  return pageMetadata(site, {
    path: defaults.path,
    absoluteTitle: fields?.title?.trim() || defaults.title,
    description: fields?.description?.trim() || defaults.description || undefined,
    image: toImage(fields?.image),
  })
}
