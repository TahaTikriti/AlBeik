// The Worker's entry: the site built by `opennextjs-cloudflare build`, plus the
// morning cron (wrangler.jsonc `triggers`), which calls the same route the
// admin's Link button uses: link new dishes to Clover and update prices.
// See https://opennext.js.org/cloudflare/howtos/custom-worker
// @ts-expect-error: generated at build time
import site from './.open-next/worker.js'

const worker = {
  fetch: site.fetch,

  /** @param {unknown} _event @param {Record<string, string>} env @param {{ waitUntil(p: Promise<unknown>): void }} ctx */
  async scheduled(_event, env, ctx) {
    const request = new Request(new URL('/cron/clover-prices', env.SERVER_URL), {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    })
    const response = await site.fetch(request, env, ctx)
    console.log('clover-prices', response.status, await response.text())
  },
}

export default worker
