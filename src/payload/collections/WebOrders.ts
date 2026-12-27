import {advance} from '../hooks/kitchen'
import type { CollectionConfig } from 'payload'

import {handlesOrders,manages} from '../access/roles'
import { orders } from '../access'

/**
 * Pickup orders placed on the website, one per checkout attempt. Written by
 * the checkout only; the owner reads them here and acts in Clover.
 */
export const WebOrders: CollectionConfig = {
  slug: 'web-orders',
  labels: { singular: 'Web order', plural: 'Web orders' },
  admin: {
    group: 'Orders',
    useAsTitle: 'pickupName',
    description:
      'Pickup orders placed on the website. Refunds and changes are made in Clover; this list is for keeping an eye on them.',
    defaultColumns: ['createdAt', 'pickupName', 'totalCents', 'status', 'printStatus'],
    pagination: { defaultLimit: 50 },
  },
  defaultSort: '-createdAt',
  endpoints: [
    {path:'/:id/advance',method:'post',handler:advance},
    {
      path: '/:id/acknowledge-ticket',
      method: 'post',
      handler: async (req) => {
        if (!handlesOrders(req.user))return Response.json({error:'Forbidden'},{status:403})
        const { acknowledgeKitchenAlert } = await import('@/lib/pickup-card/kitchen-alerts')
        return acknowledgeKitchenAlert(req)
      },
    },
    {
      path: '/:id/resolve-unpaid',
      method: 'post',
      handler: async (req) => {
        if (!manages(req.user))return Response.json({error:'Forbidden'},{status:403})
        const { resolveUnpaid } = await import('@/lib/pickup-card/resolve-unpaid')
        return resolveUnpaid(req)
      },
    },
    {
      path: '/:id/kitchen-ticket',
      method: 'get',
      handler: async (req) => {
        if (!handlesOrders(req.user))return Response.json({error:'Forbidden'},{status:403})
        const { checkKitchenTicket } = await import('@/lib/pickup-card/kitchen-ticket')
        return checkKitchenTicket(req)
      },
    },
    {
      // The live screen calls this each poll: orders the customer stopped watching still settle.
      path: '/reconcile',
      method: 'post',
      handler: async (req) => {
        if (!req.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
        if (!handlesOrders(req.user))return Response.json({error:'Forbidden'},{status:403})
        const { reconcileWebOrders } = await import('@/lib/pickup-card/reconcile-web-orders')
        return Response.json({ checked: await reconcileWebOrders(req.payload) })
      },
    },
  ],
  access: {
    read: orders,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    {name:'fulfillment',type:'text',defaultValue:'new',admin:{readOnly:true}},
    {name:'kitchenNote',type:'text',admin:{readOnly:true}},
    {name:'scheduled',type:'checkbox',admin:{readOnly:true}},
    { name: 'attemptId', type: 'text', required: true, unique: true, index: true, admin: { hidden: true } },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Waiting for payment', value: 'pending' },
        { label: 'Paid', value: 'paid' },
        { label: 'Card declined', value: 'declined' },
        { label: 'Check in Clover', value: 'review' },
        { label: 'Stopped, not charged', value: 'stopped' },
      ],
      admin: { components: { Cell: '/payload/admin/cells#OrderStatusCell' } },
    },
    {
      name: 'printStatus',
      label: 'Kitchen ticket',
      type: 'select',
      required: true,
      defaultValue: 'not-requested',
      options: [
        { label: 'Print requested', value: 'requested' },
        { label: 'Unconfirmed · check the kitchen', value: 'unconfirmed' },
        { label: 'Not sent', value: 'not-requested' },
      ],
    },
    { name: 'cleanupPending', type: 'checkbox', label: 'Check unpaid order in Clover' },
    { name: 'recoveryAfter', type: 'date', index: true, admin: { hidden: true } },
    { name: 'kitchenAcknowledgedAt', type: 'date', admin: { readOnly: true } },
    { name: 'alertDeliveredAt', type: 'date', admin: { hidden: true } },
    { name: 'alertAfter', type: 'date', admin: { hidden: true } },
    { name: 'pickupName', label: 'Name', type: 'text' },
    { name: 'phone', type: 'text' },
    { name: 'email', type: 'email' },
    {
      name: 'totalCents',
      label: 'Total',
      type: 'number',
      admin: { components: { Cell: '/payload/admin/cells#CentsCell' } },
    },
    { name: 'lines', label: 'Items', type: 'json' },
    { name: 'readyAt', label: 'Ready around', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'cloverOrderId', label: 'Clover order', type: 'text' },
    { name: 'ipHash', type: 'text', index: true, admin: { hidden: true } },
  ],
}
