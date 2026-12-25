// Only public routes and campaign labels may leave the browser. No arbitrary
// query strings, fragments, private paths, referrer paths or form values.
export function sanitizePayload(type: string, payload: Record<string, unknown>) {
  if (type !== 'event' || typeof payload.url !== 'string') return false
  try {
    const url = new URL(payload.url, 'https://albeik.us')
    const path = url.pathname
    if (!/^\/(?:our-story|visit|catering|menu(?:\/[a-z0-9-]{1,100})?|order\/(?:delivery|pickup(?:\/done)?))?$/.test(path)) return false
    const campaign = new URLSearchParams()
    if (!path.startsWith('/order/')) {
      for (const key of ['utm_source', 'utm_medium', 'utm_campaign']) {
        const value = url.searchParams.get(key)
        if (value && /^[a-z][a-z0-9_-]{0,48}$/i.test(value)) campaign.set(key, value)
      }
    }
    const source = typeof payload.referrer === 'string' && payload.referrer
      ? new URL(payload.referrer, 'https://albeik.us') : null
    return {
      ...payload,
      url: path + (campaign.size ? '?' + campaign.toString() : ''),
      referrer: source && /^https?:$/.test(source.protocol) ? source.origin : '',
    }
  } catch {
    return false
  }
}
