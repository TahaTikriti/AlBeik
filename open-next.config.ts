import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import r2IncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache'
import d1NextTagCache from '@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache'

/**
 * Public pages are static and refreshed on demand when the admin saves
 * (revalidatePath). The rendered pages are kept in R2; D1 records which paths
 * were refreshed. No time-based refresh, so no queue.
 */
export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  tagCache: d1NextTagCache,
})
