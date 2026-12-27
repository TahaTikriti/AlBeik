export const roles = ['owner', 'manager', 'kitchen', 'editor'] as const
export type Staff = { role?: string | null } | null | undefined
export const manages = (user: Staff) => user?.role === 'owner' || user?.role === 'manager'
export const handlesOrders = (user: Staff) => manages(user) || user?.role === 'kitchen'
export const editsContent = (user: Staff) => manages(user) || user?.role === 'editor'
