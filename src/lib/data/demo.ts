/**
 * Demo data: the scraped albeik.us content (src/seed/content.ts) as view
 * models, used when no database is configured. Lets anyone run or deploy the
 * site with zero setup. Same shapes as the CMS loaders, so pages and
 * components can't tell the difference.
 */
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

import { resolveOrderLinks } from '@/lib/order'
import { baseLabel } from '@/lib/pickup-card/clover-match'
import { slugify } from '@/lib/text'
import * as catering from '@/seed/catering'
import * as content from '@/seed/content'

import { toBanner, toLocation, toRichLine, toSocial, toTelHref } from './mappers'
import { pairings } from './pairings'
import type {
  AboutPageData,
  CateringPageData,
  CategoryVM,
  HomePageData,
  ImageVM,
  ItemPageData,
  MenuItemVM,
  MenuPageData,
  SiteVM,
} from './types'

const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

function image(file: { file: string; width: number; height: number }, alt: string): ImageVM {
  return {
    kind: 'image',
    url: `/seed/${file.file}`,
    alt,
    width: file.width,
    height: file.height,
    mimeType: MIME[file.file.split('.').pop() ?? ''] ?? null,
    focalX: 50,
    focalY: 50,
  }
}

const storeLinks = resolveOrderLinks(null, {
  ...content.storeLinks,
  cloverPickupUrl: process.env.CLOVER_PICKUP_URL,
})

const categorySlugs = new Map(content.categories.map((c) => [c.name, content.categorySlug(c)]))

/**
 * Demo mode (no database) sells online with simulated payments on a
 * developer's machine (`pnpm dev`), or anywhere PICKUP_MODE is set. Every
 * priced dish can go in the bag, with made-up Clover IDs.
 */
const demoPickup = Boolean(process.env.PICKUP_MODE) || process.env.NODE_ENV === 'development'

function previewPickup(index: number, item: (typeof content.menuItems)[number]): MenuItemVM['pickup'] {
  if (!demoPickup || item.price == null) return null
  const id = (n: number) => 'DEMO' + String(index).padStart(7, '0') + String(n).padStart(2, '0')
  const labels =
    item.comboPrice != null ? [baseLabel(item.name, true), 'Combo'] : ['Regular', ...(item.sizes ?? []).map((size) => size.label)]
  return { options: labels.map((label, n) => ({ label, cloverItemId: id(n) })) }
}

const items: MenuItemVM[] = content.menuItems.map((item, i) => {
  const slug = slugify(item.name)
  return {
    id: i + 1,
    slug,
    name: item.name,
    href: `/menu/${slug}`,
    description: item.description ?? null,
    image: item.image ? image(item.image, item.name) : null,
    price: item.price ?? null,
    comboPrice: item.comboPrice ?? null,
    dealPrice: item.dealPrice ?? null,
    sizes: item.sizes ?? [],
    tags: item.tags ?? [],
    category: {
      slug: categorySlugs.get(item.category) ?? slugify(item.category),
      name: item.category,
    },
    orderLinks: storeLinks,
    pairIds: [],
    pickup: previewPickup(i, item),
  }
})

export function demoSite(url: string): SiteVM {
  return {
    name: content.siteSettings.siteName,
    alternateName: content.siteSettings.alternateName,
    url,
    logo: null,
    showPrices: true,
    timezone: 'America/Chicago',
    storeOrderLinks: storeLinks,
    locations: [toLocation(content.siteSettings.location)],
    socials: content.socials.map(toSocial),
    seo: { description: content.siteSettings.defaultDescription, ogImage: null },
    banner: toBanner(content.banner),
    // On a developer's machine the demo checkout takes orders at any hour.
    pickup: { enabled: demoPickup, mode: demoPickup ? 'preview' : null, prepMinutes: 20, alwaysOpen: process.env.NODE_ENV === 'development' },
  }
}

export function demoMenu(): MenuPageData {
  const categories: CategoryVM[] = content.categories.map((category, i) => ({
    id: i + 1,
    slug: content.categorySlug(category),
    name: category.name,
    description: category.description,
    image: null,
    items: items.filter((item) => item.category.name === category.name),
  }))
  return { categories: categories.filter((c) => c.items.length > 0) }
}

export function demoItem(slug: string): ItemPageData | null {
  const item = items.find((i) => i.slug === slug)
  return item ? { item, pairs: pairings(item, demoMenu().categories) } : null
}

export function demoItemSlugs() {
  return items.map((i) => ({ slug: i.slug, updatedAt: '2026-10-12T00:00:00.000Z' }))
}

export function demoHome(): HomePageData {
  const { hero, promise, featured } = content.homepage
  const { images } = content
  return {
    hero: {
      headline: toRichLine(hero.headline),
      subline: hero.subline,
      media: image(images.hero, images.hero.alt),
      loop: content.heroLoop
        ? {
            kind: 'video',
            url: `/seed/${content.heroLoop.file}`,
            alt: images.hero.alt,
            mimeType: content.heroLoop.mimeType,
            poster: `/seed/${content.heroLoop.poster}`,
          }
        : null,
    },
    promise: {
      headline: toRichLine(promise.headline),
      body: promise.body,
      media: image(images.spread, images.spread.alt),
    },
    featured: featured.flatMap((name) => items.find((i) => i.name === name) ?? []),
    testimonials: content.testimonials.map((t, i) => ({
      id: i + 1,
      name: t.name,
      quote: t.quote,
      source: null,
      sourceUrl: null,
      avatar: null,
    })),
  }
}

export function demoCatering(): CateringPageData {
  const { phone, email } = catering.cateringContact
  return {
    intro: catering.cateringIntro,
    terms: catering.cateringTerms,
    contact: { phone, phoneHref: phone ? toTelHref(phone) : null, email },
    sections: catering.cateringSections.map((section) => ({
      slug: slugify(section.title),
      title: section.title,
      note: section.note ?? null,
      items: section.items.map((item) => ({
        name: item.name,
        tag: item.tag ?? null,
        price: item.price,
        unit: item.unit ?? null,
        description: item.description ?? null,
      })),
    })),
  }
}

export function demoAbout(): AboutPageData {
  return {
    headline: toRichLine(content.about.headline),
    body: paragraphsToLexical(content.about.markdown),
    images: [image(content.images.dining, content.images.dining.alt)],
  }
}

/** Just enough Markdown (paragraphs and "## " headings) for the about copy. */
function paragraphsToLexical(markdown: string): SerializedEditorState {
  const text = (value: string) => ({
    type: 'text',
    text: value,
    format: 0,
    detail: 0,
    mode: 'normal',
    style: '',
    version: 1,
  })
  const block = { direction: 'ltr' as const, format: '' as const, indent: 0, version: 1 }

  const children = markdown
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) =>
      chunk.startsWith('## ')
        ? { ...block, type: 'heading', tag: 'h2', children: [text(chunk.slice(3))] }
        : { ...block, type: 'paragraph', textFormat: 0, children: [text(chunk)] },
    )

  return { root: { ...block, type: 'root', children } } as unknown as SerializedEditorState
}
