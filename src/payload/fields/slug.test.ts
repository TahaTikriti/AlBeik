import type { FieldHook } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import { slugHook } from './slug'

/** Runs the hook as Payload does; `live` is whether the document has been published. */
function run(args: {
  value?: string
  name: string
  before?: { name: string; slug: string }
  live?: boolean
  drafts?: boolean
}) {
  const count = vi.fn(async () => ({ totalDocs: args.live ? 1 : 0 }))
  return slugHook('name')({
    collection: { slug: 'menu-items', versions: args.drafts === false ? {} : { drafts: {} } },
    data: { name: args.name },
    operation: args.before ? 'update' : 'create',
    originalDoc: args.before && { id: 1, ...args.before },
    req: { payload: { count } },
    value: args.value,
  } as unknown as Parameters<FieldHook>[0])
}

describe('slugHook', () => {
  it('generates the slug from the name when blank', async () => {
    expect(await run({ name: 'Lamb Shank Plate' })).toBe('lamb-shank-plate')
  })

  it('follows the name while a new draft is still being typed', async () => {
    const before = { name: 'Lamb', slug: 'lamb' }
    expect(await run({ name: 'Lamb Shank Plate', value: 'lamb', before })).toBe('lamb-shank-plate')
  })

  it('keeps the address of a dish that has been published', async () => {
    const before = { name: 'Lamb', slug: 'lamb' }
    expect(await run({ name: 'Lamb Shank', value: 'lamb', before, live: true })).toBe('lamb')
  })

  it('keeps a slug typed by hand', async () => {
    const before = { name: 'Lamb', slug: 'lamb' }
    expect(await run({ name: 'Lamb Shank', value: 'My Lamb', before })).toBe('my-lamb')
    const custom = { name: 'Lamb', slug: 'special' }
    expect(await run({ name: 'Lamb Shank', value: 'special', before: custom })).toBe('special')
  })

  it('never changes a section, which is live as soon as it is saved', async () => {
    const before = { name: 'Boxes', slug: 'boxes' }
    expect(await run({ name: 'Boxes and Feasts', value: 'boxes', before, drafts: false })).toBe('boxes')
  })
})
