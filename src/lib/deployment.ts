// Public installation settings, shared by server and client.
import { siteUrl } from './urls'

export const publicOrigin = new URL(siteUrl).origin
export const formsOrigin = process.env.NEXT_PUBLIC_DOWNLOAD_FORMS_ORIGIN?.replace(/\/+$/, '')
export const downloadCampaign = process.env.NEXT_PUBLIC_DOWNLOAD_CAMPAIGN?.trim()
