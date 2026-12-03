import 'server-only'


const STRAPI_BASE_URL = (process.env.STRAPI_BASE_URL || '').replace(
  /\/+$/,
  '',
)
const STRAPI_BOOKS_TOKEN = process.env.STRAPI_BOOKS_TOKEN || ''
const DAY_SECONDS = 60 * 60 * 24

export const BOOKS_REVALIDATE_SECONDS = DAY_SECONDS

export const bookFilter = [
  'populate[authors]=true',
  'populate[cover]=true',
  'populate[ebook]=true',
  'populate[tags]=true',
  'populate[categories]=true',
  'populate[chapters][populate][audio_file][fields][0]=documentId',
  'populate[chapters][populate][audio_file][fields][1]=url',
].join('&')

type FetchStrapiOptions = {
  revalidate?: number
  tags?: string[]
}

export function strapiUrl(path: string) {
  return `${STRAPI_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

export async function fetchStrapi<T>(
  path: string,
  { revalidate = BOOKS_REVALIDATE_SECONDS, tags = ['books'] }: FetchStrapiOptions = {},
): Promise<T> {
  if (!STRAPI_BASE_URL) throw new Error('Configure STRAPI_BASE_URL to connect the book catalog')
  if (!STRAPI_BOOKS_TOKEN) {
    throw new Error('STRAPI_BOOKS_TOKEN is required to fetch books from Strapi')
  }

  const response = await fetch(strapiUrl(path), {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${STRAPI_BOOKS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    next: { revalidate, tags },
  })

  if (!response.ok) {
    throw new Error(`Strapi books request failed for ${path}: ${response.status}`)
  }

  return response.json() as Promise<T>
}
