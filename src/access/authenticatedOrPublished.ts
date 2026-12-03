import type { Access } from 'payload'

import { hasRole } from './roles'

export const authenticatedOrPublished: Access = ({ req: { user } }) => {
  if (hasRole(user, ['admin', 'editor'])) return true

  return {
    _status: { equals: 'published' },
  }
}
