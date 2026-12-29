import type { Catering } from '@/payload-types'
import { slugify } from '@/lib/text'
import { toImage, toTelHref } from './mappers'
import type { CateringPageData } from './types'

export function toCatering(doc: Omit<Catering, 'id'>): CateringPageData {
  const phone = doc.phone?.trim() || null
  const used = new Set(['catering-order'])
  return {
    intro: doc.intro?.trim() || '',
    leadTime: doc.leadTime?.trim() || '',
    contact: {
      phone,
      phoneHref: phone ? toTelHref(phone) : null,
      email: doc.email?.trim() || null,
    },
    terms: (doc.terms ?? []).map((t) => t.text.trim()).filter(Boolean),
    sections: (doc.sections ?? []).flatMap((section) => {
      if (section.hidden) return []
      const items = (section.items ?? [])
        .filter((item) => item.available !== false)
        .map((item) => ({
          name: item.name,
          price: item.price,
          tag: item.tag ?? null,
          unit: item.unit ?? null,
          serving: item.serving?.trim() || null,
          description: item.description?.trim() || null,
          image: toImage(item.image),
        }))
      if (!items.length) return []
      const base = slugify(section.title) || 'section'
      let slug = base
      for (let i = 2; used.has(slug) || used.has(slug + '-heading'); i++) slug = base + '-' + i
      used.add(slug)
      used.add(slug + '-heading')
      return [{ slug, title: section.title, note: section.note?.trim() || null, items }]
    }),
  }
}
