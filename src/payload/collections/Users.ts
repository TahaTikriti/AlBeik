import { APIError, type CollectionConfig } from 'payload'

import { owner } from '../access'
import { roles } from '../access/roles'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Admin', plural: 'Admins' },
  admin: {
    useAsTitle: 'email',
    group: 'Admin',
    description:
      'People who can sign in here and change the website. To add someone, press Create new, type their email and a starting password, and send them both; they can change the password under Account once signed in.',
    defaultColumns: ['name', 'email', 'role'],
  },
  auth: true,
  access: {
    read: ({ req }) =>
      req.user?.role === 'owner' || (req.user ? { id: { equals: req.user.id } } : false),
    create: owner,
    update: ({ req }) =>
      req.user?.role === 'owner' || (req.user ? { id: { equals: req.user.id } } : false),
    delete: owner,
  },
  hooks: {
    beforeChange: [
      async ({ req, operation, data, originalDoc }) => {
        if (
          operation === 'create' &&
          !req.user &&
          (await req.payload.count({ collection: 'users', req })).totalDocs === 0
        )
          data.role = 'owner'
        if (
          operation === 'update' &&
          originalDoc.id === req.user?.id &&
          data.role &&
          data.role !== originalDoc.role
        )
          throw new APIError('Ask another owner to change your role.', 400, {}, true)
        return data
      },
    ],
    beforeDelete: [
      ({ req, id }) => {
        if (id === req.user?.id)
          throw new APIError('You cannot delete your own account.', 400, {}, true)
      },
    ],
  },
  fields: [
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'editor',
      options: [...roles],
      access: { update: ({ req }) => req.user?.role === 'owner' },
    },
    { name: 'name', type: 'text', admin: { description: 'Shown in the admin, e.g. Sara.' } },
  ],
}
