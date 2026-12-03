import { createGhostSignupHandler } from '@/lib/ghost-newsletter-proxy'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const handle = createGhostSignupHandler()
async function signup(request: Request, { params }: { params: Promise<{ endpoint: string }> }) {
  return handle(request, (await params).endpoint)
}
export { signup as GET, signup as POST }
