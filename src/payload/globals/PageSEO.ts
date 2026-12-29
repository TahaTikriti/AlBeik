import type { PageKey } from '@/lib/seo/pages'
import type { Field, GlobalConfig } from 'payload'
import { content } from '../access'
import { revalidateSite } from '../hooks/revalidateSite'

export const seoFields = (page: PageKey): Field[] => [
  {
    name: 'title',
    label: 'Search title',
    type: 'text',
    maxLength: 120,
    admin: { description: 'Include the business name. Leave blank for the automatic title.' },
  },
  {
    name: 'description',
    label: 'Search description',
    type: 'textarea',
    maxLength: 320,
    admin: {
      description:
        'Summarize this page for someone searching nearby. Leave blank to use the default.',
    },
  },
  {
    name: 'preview',
    type: 'ui',
    admin: {
      components: {
        Field: { path: '/payload/admin/SeoPreview#SeoPreview', serverProps: { page } },
      },
    },
  },
  {
    name: 'image',
    label: 'Social sharing image',
    type: 'upload',
    relationTo: 'media',
    filterOptions: { mimeType: { contains: 'image/' } },
    admin: { description: 'Use a 1200 × 630 photo. Otherwise the site sharing image is used.' },
  },
]

export const PageSEO: GlobalConfig = {
  slug: 'page-seo',
  label: 'SEO',
  admin: {
    group: 'Website',
    description:
      'Search results and link previews. Edit catering in Catering → SEO. Individual dishes use their name, description and photo.',
  },
  access: { read: content, update: content, readVersions: content },
  versions: { max: 20 },
  hooks: { afterChange: [revalidateSite.globalAfterChange] },
  fields: [
    {
      type: 'tabs',
      tabs: [
        { name: 'home', label: 'Home', fields: seoFields('home') },
        { name: 'menu', label: 'Menu', fields: seoFields('menu') },
        { name: 'story', label: 'Our story', fields: seoFields('story') },
        { name: 'visit', label: 'Visit', fields: seoFields('visit') },
      ],
    },
  ],
}
