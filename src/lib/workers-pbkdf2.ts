import { pbkdf2Async } from '@noble/hashes/pbkdf2.js'
import { sha256 } from '@noble/hashes/sha2.js'
import type { pbkdf2 } from 'node:crypto'

/** Cloudflare's built-in PBKDF2 refuses more rounds than this. */
const CLOUDFLARE_MAX_ROUNDS = 100_000

/**
 * Payload hashes admin passwords with 600,000 rounds of PBKDF2, which
 * Cloudflare refuses, so changing a password or adding an admin failed there.
 * This does those in JavaScript instead (under a second): same algorithm, same
 * strength, same result as Node. Everything else goes to the built-in one.
 */
export function withManyRounds(native: typeof pbkdf2): typeof pbkdf2 {
  return (password, salt, rounds, keyLength, digest, callback) => {
    if (rounds <= CLOUDFLARE_MAX_ROUNDS || digest !== 'sha256') {
      return native(password, salt, rounds, keyLength, digest, callback)
    }
    pbkdf2Async(sha256, bytes(password), bytes(salt), { c: rounds, dkLen: keyLength }).then(
      (key) => callback(null, Buffer.from(key)),
      (error: Error) => callback(error, Buffer.alloc(0)),
    )
  }
}

function bytes(input: string | NodeJS.ArrayBufferView | ArrayBuffer): Uint8Array {
  if (typeof input === 'string') return new TextEncoder().encode(input)
  if (input instanceof ArrayBuffer) return new Uint8Array(input)
  return new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
}
