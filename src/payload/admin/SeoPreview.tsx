import { getSite } from '@/lib/data'
import { pageDefaults, type PageKey } from '@/lib/seo/pages'
import { absoluteUrl } from '@/lib/seo'
import { SearchSnippet } from './SearchSnippet'

export async function SeoPreview({ page }: { page: PageKey }) {
  const site = await getSite()
  const defaults = pageDefaults(site, page)
  return (
    <SearchSnippet
      prefix={page === 'catering' ? 'seo' : page}
      title={defaults.title}
      description={defaults.description}
      url={absoluteUrl(site.url, defaults.path)}
      hiddenPage={page === 'catering' && !site.showCatering}
    />
  )
}
