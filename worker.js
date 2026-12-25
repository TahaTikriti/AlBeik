// The Worker's entry: the site built by `opennextjs-cloudflare build`, plus
// - a cache for resized photos: OpenNext resizes on every request, so each
//   result is kept in Cloudflare's edge cache (on albeik.us; workers.dev
//   addresses have no cache, so there every request resizes);
// - a redirect from www.albeik.us to albeik.us;
// - payment recovery, every minute around opening hours, and the morning cron (wrangler.jsonc `triggers`), which calls the same route
//   as the admin's Link button: link new dishes to Clover and update prices.
// See https://opennext.js.org/cloudflare/howtos/custom-worker
// @ts-expect-error: generated at build time
import site from './.open-next/worker.js'

/**
 * @typedef {{ waitUntil(p: Promise<unknown>): void }} Ctx
 * @typedef {Record<string, string>} Env
 */

/** @param {Request} request @param {Env} env @param {Ctx} ctx */
async function resizedPhoto(request, env, ctx) {
  // Next.js picks AVIF or WebP from the Accept header; cache each separately.
  const accept = request.headers.get('accept') ?? ''
  const format = accept.includes('image/avif')
    ? 'avif'
    : accept.includes('image/webp')
      ? 'webp'
      : 'original'
  const key = new Request(`${request.url}&format=${format}`)
  const cache = caches.default
  const hit = await cache.match(key)
  if (hit) return hit
  const response = await site.fetch(request, env, ctx)
  if (response.status === 200) ctx.waitUntil(cache.put(key, response.clone()))
  return response
}

const worker = {
  /** @param {Request} request @param {Env} env @param {Ctx} ctx */
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    // One address for search engines and shared links: www goes to albeik.us.
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4)
      return Response.redirect(url.toString(), 301)
    }
    if (request.method === 'GET' && url.pathname === '/_next/image') {
      return resizedPhoto(request, env, ctx)
    }
    return site.fetch(request, env, ctx)
  },

  /** @param {{cron: string}} event @param {Env} env @param {Ctx} ctx */
  async scheduled(event, env, ctx) {
    const recovery = event.cron !== '0 10 * * *'
    const job = recovery ? 'pickup-recovery' : 'clover-prices'
    const request = new Request(new URL('/cron/' + job, env.SERVER_URL), {
      method: recovery ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    })
    const response = await site.fetch(request, env, ctx)
    if (!response.ok) throw new Error(job + ' failed with status ' + response.status)
    console.log(job, response.status, await response.text())
  },
}

export default worker
