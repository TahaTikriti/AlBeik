import path from 'path'
import type { CollectionConfig } from 'payload'
import { fileURLToPath } from 'url'

import { anyone, authenticated } from '../access'
import { revalidateSite } from '../hooks/revalidateSite'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Photo or video', plural: 'Photos and videos' },
  admin: {
    useAsTitle: 'alt',
    group: 'Website',
    defaultColumns: ['filename', 'alt', 'updatedAt'],
  },
  access: {
    read: anyone,
    create: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  hooks: {
    afterChange: [revalidateSite.afterChange],
    afterDelete: [revalidateSite.afterDelete],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
      admin: { description: 'Describe the photo for people who can’t see it.' },
    },
  ],
  upload: {
    // Local disk in development; R2 on Cloudflare (payload.config.ts).
    staticDir: path.resolve(dirname, '../../../media'),
    mimeTypes: ['image/*', 'video/mp4', 'video/webm'],
    focalPoint: true,
    // Cropping needs an image library (sharp) that can't run on Cloudflare;
    // the focal point still sets which part of a photo stays in view.
    crop: false,
  },
}
