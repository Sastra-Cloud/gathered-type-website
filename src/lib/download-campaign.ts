import { downloadCampaign, formsOrigin } from './deployment'

const campaignPath = formsOrigin && downloadCampaign
  ? `${formsOrigin}/_gathered-type/public/campaigns/${encodeURIComponent(downloadCampaign)}`
  : undefined
const consentVersion = process.env.NEXT_PUBLIC_DOWNLOAD_CONSENT_VERSION
export type Locale = 'km' | 'en'

const PROOF_KEY = `book-download:${campaignPath}:${consentVersion}`
const FORM_TOKEN_TTL_MS = 14 * 60 * 1000

export interface SignupFields {
  name: string
  email: string
  phone: string
  organization: string
  emailOptIn: boolean
  phoneOptIn: boolean
  website: string
}

export interface SignupResult {
  ok: true
  email: 'not_provided' | 'stored' | 'confirmation_pending'
  phone: 'not_provided' | 'stored_unverified'
  proof: string | null
}

export class CampaignError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly retryAfter?: number,
  ) {
    super(code)
  }
}

let formToken: { value: string; siteKey?: string; fetchedAt: number } | null = null
let memoryProof: string | null = null

async function readJson(response: Response) {
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const retry = Number(response.headers.get('Retry-After'))
    throw new CampaignError(
      response.status,
      body?.code || 'unavailable',
      Number.isFinite(retry) && retry > 0 ? retry : undefined,
    )
  }
  return body
}

async function currentFormToken(refresh = false) {
  if (!campaignPath || !consentVersion) throw new CampaignError(503, 'unavailable')
  if (!refresh && formToken && Date.now() - formToken.fetchedAt < FORM_TOKEN_TTL_MS)
    return formToken
  const config = await readJson(
    await fetch(campaignPath, { cache: 'no-store', credentials: 'omit' }),
  )
  formToken = { value: config.formToken, siteKey: config.turnstileSiteKey, fetchedAt: Date.now() }
  return formToken
}

/** Seconds since the epoch at which a proof stops unlocking downloads (its first field). */
function proofExpiry(proof: string) {
  const expires = Number(proof.split('.')[0])
  return Number.isFinite(expires) ? expires : 0
}

const fresh = (proof: string | null) =>
  Boolean(proof && proofExpiry(proof) * 1000 > Date.now() + 60_000)

export function hasProof(): boolean {
  try {
    const proof = window.localStorage.getItem(PROOF_KEY)
    if (fresh(proof)) return true
    if (proof) window.localStorage.removeItem(PROOF_KEY)
  } catch {
    // Storage can be blocked (private mode); the visitor then signs up each visit.
  }
  return fresh(memoryProof)
}

function saveProof(proof: string) {
  memoryProof = proof
  try {
    window.localStorage.setItem(PROOF_KEY, proof)
  } catch {
    // Kept in memory for this page only.
  }
}

/**
 * Records the signup and stores the returned proof. A retry of the same submission must reuse
 * `requestId`; the service then returns the original outcome instead of a second signup.
 */
export async function signup(
  fields: SignupFields,
  locale: Locale,
  requestId: string,
  verify: (siteKey: string, action: string) => Promise<string>,
): Promise<SignupResult> {
  const send = async (config: Awaited<ReturnType<typeof currentFormToken>>) => {
    const turnstile = config.siteKey ? await verify(config.siteKey, 'signup') : undefined
    return readJson(
      await fetch(`${campaignPath}/signups`, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields,
          locale,
          consentVersion,
          requestId,
          turnstile,
          formToken: config.value,
        }),
      }),
    )
  }
  let result: SignupResult
  try {
    result = await send(await currentFormToken())
  } catch (error) {
    if (!(error instanceof CampaignError) || error.code !== 'form_token') throw error
    result = await send(await currentFormToken(true))
  }
  if (result.proof) saveProof(result.proof)
  return result
}
