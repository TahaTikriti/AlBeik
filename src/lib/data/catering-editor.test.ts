import { describe, it, expect, vi } from 'vitest'
import { Catering, validPhone, validPrice } from '@/payload/globals/Catering'
import { PageSEO } from '@/payload/globals/PageSEO'
import type { Media } from '@/payload-types'
import { toCatering } from './catering'
import { demoCatering, demoSite } from './demo'
import { cateringJsonLd, restaurantJsonLd, serializeJsonLd } from '@/lib/seo'
import { editedMetadata, pageDefaults } from '@/lib/seo/pages'
import { cateringSections } from '@/seed/catering'
import { up } from '@/migrations/20261229_174126_catering_editor'
import { content } from '@/payload/access'
import { getPageMetadata } from './index'

const site = demoSite('https://albeik.us')
const photo = {
  url: '/photo.jpg',
  alt: 'Tray',
  width: 1200,
  height: 630,
  mimeType: 'image/jpeg',
} as Media
const item = { name: 'Side', price: 4.99 }
describe('Catering editor', () => {
  it('seeds the 51 original items in 12 sections in a single private write and leaves visibility alone', async () => {
    const execute = vi.fn(),
      updateGlobal = vi.fn()
    const req = {}
    await up({ db: { execute }, payload: { updateGlobal }, req } as unknown as Parameters<
      typeof up
    >[0])
    expect(execute).toHaveBeenCalledOnce()
    expect(updateGlobal).toHaveBeenCalledOnce()
    const input = updateGlobal.mock.calls[0]![0]
    expect(input.slug).toBe('catering')
    expect(input.req).toBe(req)
    expect(input.context.disableRevalidate).toBe(true)
    expect(toCatering(input.data)).toEqual(demoCatering())
    expect(input.data.sections).toHaveLength(12)
    expect(input.data.sections.flatMap((s: { items: unknown[] }) => s.items)).toHaveLength(51)
    for (const s of cateringSections) {
      expect(s.title.length).toBeLessThanOrEqual(100)
      expect(s.note?.length ?? 0).toBeLessThanOrEqual(800)
      for (const i of s.items) {
        expect(validPrice(i.price)).toBe(true)
        expect(i.name.length).toBeLessThanOrEqual(120)
        expect(i.description?.length ?? 0).toBeLessThanOrEqual(1500)
      }
    }
  })
  it('removes empty and hidden sections without restoring the original menu', () => {
    expect(toCatering({ sections: [] }).sections).toEqual([])
    expect(
      toCatering({
        sections: [
          { title: 'Closed', hidden: true, items: [item] },
          { title: 'Empty' },
          { title: 'Sold out', items: [{ ...item, available: false }] },
        ],
      }).sections,
    ).toEqual([])
  })
  it('preserves reorder, photos, contact and distinct anchors', () => {
    const data = toCatering({
      phone: '(816) 555-0101',
      email: ' test@example.com ',
      sections: ['Sides', 'Sides', 'مقبلات'].map((title) => ({
        title,
        items: [{ ...item, name: 'First', image: photo, serving: '8 people' }, item],
      })),
    })
    expect(data.contact).toMatchObject({ phoneHref: 'tel:+18165550101', email: 'test@example.com' })
    expect(data.sections.map((s) => s.slug)).toEqual(['sides', 'sides-2', 'section'])
    expect(data.sections[0]?.items.map((i) => i.name)).toEqual(['First', 'Side'])
    expect(data.sections[0]?.items[0]).toMatchObject({
      image: { alt: 'Tray' },
      serving: '8 people',
    })
    expect(toCatering({}).contact.phoneHref).toBeNull()
  })
  it('validates phone and currency', () => {
    for (const n of [0, -1, NaN, Infinity, 1.005, undefined]) expect(validPrice(n)).not.toBe(true)
    expect(validPhone('+1 (816) 555-0101')).toBe(true)
    expect(validPhone('')).toBe(true)
    expect(validPhone('123')).not.toBe(true)
  })
  it('restricts raw content and revisions to the editorial team', () => {
    for (const cfg of [Catering, PageSEO]) {
      expect(cfg.versions).toEqual({ max: 20 })
      for (const rule of [cfg.access?.read, cfg.access?.update, cfg.access?.readVersions]) {
        expect(rule).toBe(content)
        for (const role of ['owner', 'manager', 'editor', 'kitchen', null]) {
          expect(
            content({ req: { user: role ? { role } : null } } as Parameters<typeof content>[0]),
          ).toBe(['owner', 'manager', 'editor'].includes(role ?? ''))
        }
      }
    }
  })
})
describe('SEO', () => {
  it('projects only visible catering prices and escapes unsafe text', () => {
    const data = toCatering({
      sections: [
        {
          title: 'Trays',
          items: [
            { ...item, available: false, name: 'Secret' },
            { ...item, name: '</script>', unit: 'per tray', tag: 'vegan', image: photo },
          ],
        },
      ],
    })
    const json = cateringJsonLd(site, data)
    expect(json.hasMenuSection[0]?.hasMenuItem).toHaveLength(1)
    expect(json.hasMenuSection[0]?.hasMenuItem[0]).toMatchObject({
      offers: { price: '4.99', priceCurrency: 'USD', description: 'per tray' },
      image: 'https://albeik.us/photo.jpg',
    })
    expect(serializeJsonLd(json)).not.toMatch(/Secret|<\/script>/)
  })
  it('keeps hidden catering out of restaurant data and page metadata', async () => {
    expect(restaurantJsonLd(site).hasMenu).toBe('https://albeik.us/menu')
    expect(await getPageMetadata(site, 'catering')).toEqual({})
    expect(restaurantJsonLd({ ...site, showCatering: true }).hasMenu).toContain(
      'https://albeik.us/catering',
    )
  })
  it('keeps automatic titles and canonical paths when overrides are cleared', () => {
    for (const key of ['home', 'menu', 'story', 'visit', 'catering'] as const) {
      const d = pageDefaults(site, key)
      const meta = editedMetadata(site, key, { title: ' ', description: ' ' })
      expect(meta.title).toEqual({ absolute: d.title })
      expect(meta.alternates?.canonical).toBe(d.path)
      expect(meta.openGraph?.description).toBe(d.description)
    }
  })
  it('uses the edited title, description and share photo without duplicating the site name', () => {
    const meta = editedMetadata(site, 'catering', {
      title: ' Trays ',
      description: ' Order here ',
      image: photo,
    })
    expect(meta.title).toEqual({ absolute: 'Trays' })
    expect(meta.twitter).toMatchObject({
      card: 'summary_large_image',
      title: 'Trays',
      images: [{ url: '/photo.jpg' }],
    })
    expect(meta.openGraph).toMatchObject({
      title: 'Trays',
      description: 'Order here',
      images: [{ url: '/photo.jpg', alt: 'Tray' }],
    })
  })
})
