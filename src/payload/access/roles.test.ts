import { it, expect } from 'vitest'
import { editsContent, handlesOrders, manages } from './roles'
it.each([
  ['owner', true, true, true],
  ['manager', true, true, true],
  ['editor', true, false, false],
  ['kitchen', false, true, false],
  ['other', false, false, false],
] as const)('limits %s access', (role, edit, orders, manage) => {
  expect([editsContent({ role }), handlesOrders({ role }), manages({ role })]).toEqual([
    edit,
    orders,
    manage,
  ])
})
