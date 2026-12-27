import {audit} from '@/lib/hours/operations'
import {editsContent} from '../access/roles'
import type { CollectionConfig } from 'payload'

import { previewUrl } from '@/lib/preview'

import { content, publishedOrAuthenticated } from '../access'
import { revalidateSite } from '../hooks/revalidateSite'
import { priceEditable, sizesEditable } from '../fields/cloverPriced'
import { orderUrlField } from '../fields/orderUrl'
import { slugField } from '../fields/slug'
import { sortOrderField } from '../fields/sortOrder'

export const MENU_TAGS = [
  { label: 'Spicy', value: 'spicy' },
  { label: 'Vegetarian', value: 'vegetarian' },
  { label: 'Vegan', value: 'vegan' },
  { label: 'Popular', value: 'popular' },
  { label: 'New', value: 'new' },
  { label: 'Signature', value: 'signature' },
] as const

export const MenuItems: CollectionConfig = {
  slug: 'menu-items',
  labels: { singular: 'Dish', plural: 'Dishes' },
  admin: {
    useAsTitle: 'name',
    group: 'Menu',
    description: 'Every dish on the site. Open one to change its name, description or photo.',
    // Prices next to the name: on a phone only the first columns fit.
    defaultColumns: ['name', 'price', 'comboPrice', 'dealPrice', 'available', 'category'],
    pagination: { defaultLimit: 100 },
    listSearchableFields: ['name', 'shortDescription'],
    livePreview: { url: ({ data }) => previewUrl(`/menu/${data?.slug ?? ''}`) },
    preview: (data) => previewUrl(`/menu/${data?.slug ?? ''}`),
  },
  // By menu section, then position in it. Sections sort by when they were
  // created (the seed creates them in menu order), not by their own position.
  defaultSort: ['category', 'sortOrder'],
  access: {
    read: publishedOrAuthenticated,
    create: content,
    update: content,
    delete: content,
  },
  versions: {
    // Autosave drives live preview as the editor types.
    drafts: { autosave: { interval: 400 } },
    maxPerDoc: 25,
  },
  hooks: {
    afterChange: [revalidateSite.afterChange,async({doc,previousDoc,req})=>{
      if(req.user && doc._status!=='draft'){
       const changes=['price','comboPrice','sizes','dealPrice','available','pickupOptions'].filter(k=>JSON.stringify(previousDoc?.[k])!==JSON.stringify(doc[k]))
       if(changes.length)await audit(req.payload,req.user.id,doc.name+' · '+changes.join(', '))
      }
    }],
    afterDelete: [revalidateSite.afterDelete],
  },
  endpoints: [
    {
      // GET /api/menu-items/clover-items: the live shop's items for the Clover item picker.
      path: '/clover-items',
      method: 'get',
      handler: async (req) => {
        if (!editsContent(req.user)) return Response.json({ error: 'Log in first.' }, { status: 401 })
        const { shopItemList } = await import('@/lib/pickup-card/clover-prices')
        try {
          return Response.json({ items: await shopItemList() })
        } catch {
          return Response.json({ items: null, error: 'Clover did not answer.' }, { status: 502 })
        }
      },
    },
  ],
  fields: [
    { name: 'name', label: 'Dish name', type: 'text', required: true },
    slugField('name'),
    {name:'allergenNote',type:'textarea',label:'Verified allergen information',admin:{description:'Only publish information confirmed by the kitchen. Leave blank if unknown.'}},
    { name: 'shortDescription', label: 'Description', type: 'textarea' },
    {
      name: 'category',
      type: 'relationship',
      relationTo: 'categories',
      required: true,
      admin: { position: 'sidebar', description: 'The menu section this dish appears in.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'price',
          type: 'number',
          min: 0,
          access: { update: priceEditable },
          admin: {
            step: 0.01,
            description:
              'In dollars, e.g. 11.65. For sandwiches, the sandwich alone. A dish linked to Clover takes Clover\'s price every morning and can\'t be changed here: change it in Clover.',
            components: { Cell: '/payload/admin/cells#PriceCell' },
          },
        },
        {
          name: 'comboPrice',
          label: 'Combo price',
          type: 'number',
          min: 0,
          access: { update: priceEditable },
          admin: {
            step: 0.01,
            description:
              'Only for sandwiches sold as a combo (with fries and a drink). Linked to Clover: the sandwich plus Clover\'s cheapest Combo choice.',
            components: { Cell: '/payload/admin/cells#PriceCell' },
          },
        },
      ],
    },
    {
      name: 'sizes',
      label: 'Other sizes',
      type: 'array',
      maxRows: 3,
      labels: { singular: 'Size', plural: 'Sizes' },
      access: { update: sizesEditable },
      admin: {
        description:
          'Optional, e.g. "Half portion" 5.10 or "12 pieces" 21.41. When each size is its own Clover item, Clover sets them.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', required: true, admin: { placeholder: 'Half portion' } },
            { name: 'price', type: 'number', required: true, min: 0, admin: { step: 0.01 } },
          ],
        },
      ],
    },
    {
      name: 'dealPrice',
      label: 'Deal price',
      type: 'number',
      min: 0,
      validate: (
        value: number | null | undefined,
        { siblingData }: { siblingData: { price?: number | null } },
      ) => {
        // A custom validate replaces Payload's own number check, so `min` is
        // enforced here too.
        if (value == null) return true
        if (value <= 0) return 'The deal price has to be more than $0.'
        if (typeof siblingData?.price === 'number' && value >= siblingData.price) {
          return 'The deal price has to be lower than the price.'
        }
        return true
      },
      admin: {
        step: 0.01,
        description:
          'Only works for a dish customers can\'t order on the website: it shows this price and crosses out the normal one. Dishes ordered online always sell at Clover\'s price, so announce those offers in Site settings → Offer banner.',
        components: { Cell: '/payload/admin/cells#PriceCell' },
      },
    },
    {
      name: 'image',
      label: 'Photo',
      type: 'upload',
      relationTo: 'media',
      filterOptions: { mimeType: { contains: 'image' } },
      admin: { description: 'Square photos look best. Without one, the dish shows as text.' },
    },
    {
      name: 'tags',
      label: 'Labels',
      type: 'select',
      hasMany: true,
      options: [...MENU_TAGS],
      admin: { description: 'Optional. Halal is said site-wide, no label needed.' },
    },
    {
      name: 'pairsWith',
      label: 'Goes well with',
      type: 'relationship',
      relationTo: 'menu-items',
      hasMany: true,
      maxRows: 4,
      filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
      admin: {
        description:
          'Optional. Up to 4 dishes shown under this one as "Goes well with". Leave it empty and the website picks them itself (a dip, a side, a drink, a dessert).',
      },
    },
    {
      name: 'available',
      label: 'On the menu',
      type: 'checkbox',
      defaultValue: true,
      admin: {
        position: 'sidebar',
        description:
          'Untick to hide this dish from the site (sold out, seasonal). Nothing is lost.',
        components: { Cell: '/payload/admin/cells#AvailableCell' },
      },
    },
    {
      type: 'collapsible',
      label: 'Online ordering (Clover)',
      admin: {
        initCollapsed: true,
        description:
          'Links this dish to its Clover item(s), so customers can order it on the website and its price follows Clover. Use "Link dishes to Clover" in Site settings → Ordering to fill these in automatically.',
      },
      fields: [
        {
          name: 'pickupOptions',
          label: 'Clover options',
          type: 'array',
          maxRows: 6,
          labels: { singular: 'Option', plural: 'Options' },
          admin: {
            description:
              'One row per way it is sold, e.g. "6 pieces" and "12 pieces", each with its Clover item picked from the list. The names may differ from Clover\'s. Combos, sides and extras come from Clover automatically.',
          },
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'label',
                  type: 'text',
                  required: true,
                  admin: { placeholder: 'Sandwich', width: '40%' },
                },
                {
                  name: 'cloverItemId',
                  label: 'Clover item ID',
                  type: 'text',
                  required: true,
                  admin: { width: '60%', components: { Field: '/payload/admin/CloverItemField#CloverItemField' } },
                  validate: (value: string | null | undefined) =>
                    /^[A-Z0-9]{13}$/.test(value ?? '') ||
                    'A Clover item ID is 13 capital letters and digits.',
                },
              ],
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Order links (optional)',
      admin: {
        initCollapsed: true,
        description:
          'Links straight to this dish in the apps. Without one, the order button opens the restaurant page set in Site settings.',
      },
      fields: [
        orderUrlField({
          name: 'doordashUrl',
          label: 'DoorDash item link',
          platform: 'doordash',
          description: 'In the DoorDash app, open the dish and use Share.',
        }),
        orderUrlField({
          name: 'uberEatsUrl',
          label: 'Uber Eats item link',
          platform: 'ubereats',
          description: 'In the Uber Eats app, open the dish and use Share.',
        }),
      ],
    },
    sortOrderField,
  ],
}
