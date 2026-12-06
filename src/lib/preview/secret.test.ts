import { describe, expect, it } from 'vitest'

import { previewSecret } from '.'

const env = (values: Record<string, string>) => values as unknown as NodeJS.ProcessEnv

describe('previewSecret', () => {
  it('uses PREVIEW_SECRET when set', () => {
    expect(previewSecret(env({ PREVIEW_SECRET: 'own', PAYLOAD_SECRET: 'p' }))).toBe('own')
  })

  it('derives a stable secret from PAYLOAD_SECRET, not the secret itself', () => {
    const a = previewSecret(env({ PAYLOAD_SECRET: 'payload-secret' }))
    expect(a).toMatch(/^[0-9a-f]{32}$/)
    expect(a).not.toContain('payload-secret')
    expect(previewSecret(env({ PAYLOAD_SECRET: 'payload-secret' }))).toBe(a)
    expect(previewSecret(env({ PAYLOAD_SECRET: 'other' }))).not.toBe(a)
  })

  it('is empty without either, so preview links are refused', () => {
    expect(previewSecret(env({}))).toBe('')
  })
})
