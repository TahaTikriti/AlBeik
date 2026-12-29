import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { r2Storage } from '@payloadcms/storage-r2'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import crypto from 'crypto'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'

import { withManyRounds } from './lib/workers-pbkdf2'
import { Categories } from './payload/collections/Categories'
import { CheckoutSteps } from './payload/collections/CheckoutSteps'
import { Media } from './payload/collections/Media'
import { MenuItems } from './payload/collections/MenuItems'
import { Testimonials } from './payload/collections/Testimonials'
import { Users } from './payload/collections/Users'
import { WebOrders } from './payload/collections/WebOrders'
import { Catering } from './payload/globals/Catering'
import { PageSEO } from './payload/globals/PageSEO'
import { About } from './payload/globals/About'
import { Homepage } from './payload/globals/Homepage'
import { SiteSettings } from './payload/globals/SiteSettings'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * On Cloudflare the database is reached through Hyperdrive and photos live in
 * R2, both handed to the Worker as bindings (wrangler.jsonc). Everywhere else
 * (`next dev`, `next build`, `payload migrate`, tests) the database is
 * DATABASE_URL and uploads go to the local media/ folder.
 */
const onWorkers = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers'
type Bindings = {
  HYPERDRIVE?: { connectionString: string }
  MEDIA?: Parameters<typeof r2Storage>[0]['bucket']
}
// Admin passwords need more hashing rounds than Cloudflare's built-in allows.
if (onWorkers) crypto.pbkdf2 = withManyRounds(crypto.pbkdf2)
const bindings = (onWorkers ? (await getCloudflareContext({ async: true })).env : {}) as Bindings

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' · AlBeik admin',
    },
    components: {
      graphics: {
        Logo: '/payload/admin/Logo#Logo',
        Icon: '/payload/admin/Icon#Icon',
      },
      // The admin's home page: what's live, quick actions, every section.
      views: {
        dashboard: { Component: '/payload/admin/Dashboard#Dashboard' },
        // Today's website orders, live (polled), with a chime.
        analytics: {
          Component: '/payload/admin/AnalyticsView#AnalyticsView',
          path: '/analytics',
          meta: { title: 'Website analytics' },
        },
        webOrders: {
          Component: '/payload/admin/WebOrdersView#WebOrdersView',
          path: '/web-orders',
          meta: { title: 'Web orders' },
        },
      },
    },
    // Matches the sizes the site is checked at.
    livePreview: {
      breakpoints: [
        { label: 'Phone', name: 'phone', width: 375, height: 812 },
        { label: 'Tablet', name: 'tablet', width: 768, height: 1024 },
        { label: 'Desktop', name: 'desktop', width: 1280, height: 800 },
      ],
    },
  },
  collections: [MenuItems, Categories, Testimonials, WebOrders, Media, Users, CheckoutSteps],
  globals: [Homepage, About, SiteSettings, Catering, PageSEO],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  graphQL: {
    disable: true,
  },
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: bindings.HYPERDRIVE?.connectionString || process.env.DATABASE_URL || '',
      // A Worker can't reuse a connection from an earlier request, so each one
      // is used once; Hyperdrive keeps the real connections to Neon warm.
      ...(onWorkers ? { maxUses: 1 } : {}),
    },
    migrationDir: path.resolve(dirname, 'migrations'),
    // Migrations only, in every environment. Mixing dev-mode push with
    // migrations on one database makes Payload prompt interactively.
    push: false,
  }),
  plugins: [
    // Photos and the hero video live in R2. Their links are absolute
    // (MEDIA_URL in wrangler.jsonc): Next.js on Cloudflare can only resize a
    // photo it fetches by URL. Payload still serves /api/media/file/<name>
    // from the bucket, with range requests so the video plays on iPhones.
    r2Storage({
      enabled: Boolean(bindings.MEDIA),
      bucket: bindings.MEDIA as NonNullable<Bindings['MEDIA']>,
      collections: {
        media: {
          generateFileURL: ({ filename, prefix }) =>
            `${process.env.MEDIA_URL ?? '/api/media/file'}/${prefix ? `${prefix}/` : ''}${encodeURIComponent(filename)}`,
        },
      },
      // Same database columns with or without R2, so one set of migrations.
      alwaysInsertFields: true,
    }),
  ],
})
