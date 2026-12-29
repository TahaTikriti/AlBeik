import type { GlobalConfig } from 'payload'
import { content } from '../access'
import { revalidateSite } from '../hooks/revalidateSite'
import { seoFields } from './PageSEO'

export const validPrice = (n: number | null | undefined) =>
  (typeof n === 'number' &&
    Number.isFinite(n) &&
    n > 0 &&
    n <= 999999.99 &&
    Number(n.toFixed(2)) === n) ||
  'Enter a positive dollar amount with at most two decimal places.'

export const validPhone = (value?: string | null) =>
  !value ||
  (/^\+?[\d ().-]+$/.test(value.trim()) && /^1?\d{10}$/.test(value.replace(/\D/g, ''))) ||
  'Enter a US number with area code or leave blank.'

export const Catering: GlobalConfig = {
  slug: 'catering',
  label: 'Catering',
  admin: {
    group: 'Website',
    description:
      'Drag sections and items to reorder them. Save updates the catering menu only. Owners and managers control visibility in Site settings → General.',
  },
  access: { read: content, update: content, readVersions: content },
  versions: { max: 20 },
  hooks: { afterChange: [revalidateSite.globalAfterChange] },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Menu',
          fields: [
            {
              name: 'sections',
              type: 'array',
              labels: { singular: 'Section', plural: 'Sections' },
              admin: {
                initCollapsed: true,
                components: { RowLabel: '/payload/admin/CateringLabels#SectionLabel' },
              },
              fields: [
                { name: 'title', type: 'text', required: true, maxLength: 100 },
                { name: 'note', label: 'Section note', type: 'textarea', maxLength: 800 },
                {
                  name: 'hidden',
                  type: 'checkbox',
                  label: 'Hide this entire section',
                  defaultValue: false,
                },
                {
                  name: 'items',
                  type: 'array',
                  labels: { singular: 'Item', plural: 'Items' },
                  admin: {
                    initCollapsed: true,
                    components: { RowLabel: '/payload/admin/CateringLabels#ItemLabel' },
                  },
                  fields: [
                    { name: 'name', type: 'text', required: true, maxLength: 120 },
                    {
                      name: 'available',
                      type: 'checkbox',
                      defaultValue: true,
                      label: 'Available',
                      admin: { description: 'Uncheck to hide this item without deleting it.' },
                    },
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'price',
                          label: 'Price (USD)',
                          type: 'number',
                          required: true,
                          min: 0.01,
                          validate: validPrice,
                          admin: { step: 0.01 },
                        },
                        {
                          name: 'unit',
                          label: 'Price applies to',
                          type: 'select',
                          options: [
                            'each',
                            'per person',
                            'per portion',
                            'per tray',
                            'per box',
                            'per dozen',
                          ],
                          admin: {
                            isClearable: true,
                            description: 'Leave blank for the whole item.',
                          },
                        },
                      ],
                    },
                    {
                      name: 'serving',
                      label: 'Serving size',
                      type: 'text',
                      maxLength: 100,
                      admin: { placeholder: 'Serves 8–10' },
                    },
                    { name: 'description', type: 'textarea', maxLength: 1500 },
                    {
                      name: 'tag',
                      type: 'select',
                      label: 'Dietary label',
                      options: ['vegan', 'vegetarian'],
                      admin: { isClearable: true },
                    },
                    {
                      name: 'image',
                      type: 'upload',
                      label: 'Photo',
                      relationTo: 'media',
                      filterOptions: { mimeType: { contains: 'image/' } },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Ordering & contact',
          fields: [
            { name: 'intro', type: 'textarea', label: 'Introduction', maxLength: 600 },
            { name: 'leadTime', type: 'text', label: 'Advance notice', maxLength: 180 },
            {
              name: 'phone',
              type: 'text',
              validate: validPhone,
              admin: { description: 'Leave blank to use the restaurant phone.' },
            },
            { name: 'email', type: 'email', label: 'Catering email' },
            {
              name: 'terms',
              type: 'array',
              labels: { singular: 'Policy', plural: 'Ordering policies' },
              fields: [{ name: 'text', type: 'textarea', required: true, maxLength: 600 }],
            },
          ],
        },
        { name: 'seo', label: 'SEO', fields: seoFields('catering') },
      ],
    },
  ],
}
