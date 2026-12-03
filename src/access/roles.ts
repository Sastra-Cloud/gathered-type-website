import type { Access, FieldAccess } from 'payload'

export type EditorialRole = 'admin' | 'author' | 'editor'

type RoleUser = {
  role?: null | EditorialRole
}

function roleFromUser(user: unknown): null | EditorialRole {
  if (!user || typeof user !== 'object' || !('role' in user)) return null

  const role = (user as RoleUser).role
  return role === 'admin' || role === 'editor' || role === 'author' ? role : null
}

export function hasRole(user: unknown, roles: EditorialRole[]): boolean {
  const role = roleFromUser(user)
  return role !== null && roles.includes(role)
}

export const admins: Access = ({ req: { user } }) => hasRole(user, ['admin'])

export const editorsAndAdmins: Access = ({ req: { user } }) =>
  hasRole(user, ['admin', 'editor'])

export const adminFieldAccess: FieldAccess = ({ req: { user } }) =>
  hasRole(user, ['admin'])

export const editorAdminFieldAccess: FieldAccess = ({ req: { user } }) =>
  hasRole(user, ['admin', 'editor'])
