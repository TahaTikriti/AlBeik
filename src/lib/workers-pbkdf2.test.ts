import crypto from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'

import { withManyRounds } from './workers-pbkdf2'

/** Cloudflare's built-in version: fine up to 100,000 rounds, an error above. */
const cloudflare = vi.fn(((password, salt, rounds, length, digest, callback) => {
  if (rounds > 100_000) throw new Error('iteration counts above 100000 are not supported')
  crypto.pbkdf2(password, salt, rounds, length, digest, callback)
}) as typeof crypto.pbkdf2)

const hash = (password: string, rounds: number, length: number) =>
  new Promise<string>((resolve, reject) =>
    withManyRounds(cloudflare)(password, 'a-salt', rounds, length, 'sha256', (error, key) =>
      error ? reject(error) : resolve(key.toString('hex')),
    ),
  )

describe('withManyRounds', () => {
  it("matches Node's hash at Payload's 600,000 rounds", async () => {
    const expected = crypto.pbkdf2Sync('pässword 1', 'a-salt', 600_000, 32, 'sha256').toString('hex')
    expect(await hash('pässword 1', 600_000, 32)).toBe(expected)
    expect(cloudflare).not.toHaveBeenCalled()
  }, 20_000)

  it('leaves older, shorter hashes to the built-in version', async () => {
    const expected = crypto.pbkdf2Sync('old', 'a-salt', 25_000, 512, 'sha256').toString('hex')
    expect(await hash('old', 25_000, 512)).toBe(expected)
    expect(cloudflare).toHaveBeenCalledOnce()
  })
})
