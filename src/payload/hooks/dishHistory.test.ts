import { expect, it, vi } from 'vitest'

const audit = vi.hoisted(() => vi.fn())
vi.mock('@/lib/hours/operations', () => ({ audit }))
import { dishChanges, dishHistory } from './dishHistory'

const live = { id: 7, name: 'Falafel', _status: 'published', price: 10, sizes: [], available: true }

it('compares with what visitors saw, ignoring empty values and row ids', () => {
  expect(dishChanges(live, { ...live, price: 12 })).toEqual(['price'])
  expect(dishChanges({ ...live, sizes: null }, live)).toEqual([])
  expect(
    dishChanges(
      { sizes: [{ id: 'a', label: 'Half', price: 5 }] },
      { sizes: [{ id: 'b', label: 'Half', price: 5 }] },
    ),
  ).toEqual([])
})

async function publish(published: object, autosaved: object, doc: object) {
  audit.mockClear()
  const req = {
    user: { id: 4 },
    context: {} as object,
    // As Payload's Local API does: the request gets a new context object.
    payload: {
      findByID: vi.fn(async () => {
        req.context = { ...req.context }
        return published
      }),
    },
  }
  const shared = { req, collection: { slug: 'menu-items' } }
  await dishHistory.beforeChange({ ...shared, context: req.context, operation: 'update', data: doc, originalDoc: autosaved } as never)
  await dishHistory.afterChange({ ...shared, context: req.context, operation: 'update', doc, previousDoc: autosaved } as never)
}

it('records a price published after autosave already stored it as a draft', async () => {
  const next = { ...live, price: 12 }
  await publish(live, { ...next, _status: 'draft' }, next)
  expect(audit).toHaveBeenCalledWith(expect.anything(), 4, 'Falafel · price')
})

it('stays quiet for draft saves and for publishing without a tracked change', async () => {
  await publish(live, live, { ...live, price: 12, _status: 'draft' })
  expect(audit).not.toHaveBeenCalled()
  await publish(live, { ...live, _status: 'draft' }, live)
  expect(audit).not.toHaveBeenCalled()
})
