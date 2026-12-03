import type { PayloadRequest } from 'payload'

import { hasRole } from '../access/roles'

// Shared auth gate for the Payload jobs runner (`jobs.access.run`) and the
// evergreen tick endpoint: an authenticated admin (cookie) OR the scheduled
// scheduled task's bearer token. Without a token configured, only admins pass.
export function isJobsRunAuthorized(req: PayloadRequest): boolean {
  if (hasRole(req.user, ['admin'])) return true
  const token = process.env.PAYLOAD_JOBS_RUN_TOKEN
  if (!token) return false
  return req.headers.get('authorization') === `Bearer ${token}`
}
