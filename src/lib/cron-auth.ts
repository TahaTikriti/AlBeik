import { timingSafeEqual } from 'node:crypto'

export function authorized(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  const sent = request.headers.get('authorization') ?? ''
  if (!secret) return false
  const expected = Buffer.from('Bearer ' + secret)
  const given = Buffer.from(sent)
  return given.length === expected.length && timingSafeEqual(given, expected)
}
