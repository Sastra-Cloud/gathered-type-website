import { excerptFromContent } from '../excerpt'

const DEFAULT_SLUG_MODEL = 'google/gemini-3-flash-preview'
const DEFAULT_SEO_MODEL = 'anthropic/claude-sonnet-5'
const MAX_TITLE_LENGTH = 220
const MAX_CONTEXT_LENGTH = 1600
const MAX_GEO_CONTEXT_LENGTH = 3000
const SEO_DESCRIPTION_MIN = 100
const SEO_DESCRIPTION_MAX = 150
const GEO_DESCRIPTION_MIN = 320
const GEO_DESCRIPTION_MAX = 650
const KHMER_RE = /[\u1780-\u17ff]/

type ChatMessage = {
  role: 'system' | 'user'
  content: string
}

type ChatResponse = {
  choices?: Array<{
    message?: {
      content?: string | null
    }
  }>
}

type StructuredOutput = {
  name: string
  schema: Record<string, unknown>
}

const descriptionSchemaProperty = {
  type: 'string',
  minLength: SEO_DESCRIPTION_MIN,
  maxLength: SEO_DESCRIPTION_MAX,
  description:
    'A 100-150 Unicode character Khmer meta description based on the article body. Do not copy full source paragraphs.',
}

const geoDescriptionSchemaProperty = {
  type: 'string',
  minLength: GEO_DESCRIPTION_MIN,
  maxLength: GEO_DESCRIPTION_MAX,
  description:
    'A 320-650 Unicode character Khmer answer summary based on the article body, written in three concise sentences. Do not copy full source paragraphs.',
}

const slugOutput: StructuredOutput = {
  name: 'english_slug',
  schema: {
    type: 'object',
    properties: {
      slug: {
        type: 'string',
        description: 'A lowercase English URL slug using only a-z, 0-9, and hyphens.',
      },
    },
    required: ['slug'],
    additionalProperties: false,
  },
}

const seoDescriptionOutput: StructuredOutput = {
  name: 'khmer_seo_description',
  schema: {
    type: 'object',
    properties: {
      description: descriptionSchemaProperty,
    },
    required: ['description'],
    additionalProperties: false,
  },
}

const geoDescriptionOutput: StructuredOutput = {
  name: 'khmer_geo_description',
  schema: {
    type: 'object',
    properties: {
      geoDescription: geoDescriptionSchemaProperty,
    },
    required: ['geoDescription'],
    additionalProperties: false,
  },
}

export function slugifyAscii(value: string): string {
  return value
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96)
}

function slugModel() {
  return process.env.OPENROUTER_SLUG_MODEL || process.env.OPENROUTER_MODEL || DEFAULT_SLUG_MODEL
}

function seoModel() {
  return process.env.OPENROUTER_SEO_MODEL || DEFAULT_SEO_MODEL
}

function geoModel() {
  return process.env.OPENROUTER_GEO_MODEL || process.env.OPENROUTER_SEO_MODEL || DEFAULT_SEO_MODEL
}

function appTitle() {
  return process.env.OPENROUTER_APP_NAME || 'Gathered Type Website'
}

function cleanText(value: unknown, maxLength = MAX_CONTEXT_LENGTH) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength)
}

function normalizeText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim()
}

function charCount(value: string) {
  return Array.from(value).length
}

function hasKhmer(value: string) {
  return KHMER_RE.test(value)
}

function trimToCharLimit(value: string, maxLength: number, minBoundary = 0) {
  const normalized = normalizeText(value)

  if (charCount(normalized) <= maxLength) return normalized

  const clipped = Array.from(normalized).slice(0, maxLength).join('').trim()
  const boundaryIndexes = ['។', '៖', '?', '!', '.'].map((boundary) => clipped.lastIndexOf(boundary))
  const sentenceBoundary = Math.max(...boundaryIndexes)

  if (sentenceBoundary > 0) {
    const sentence = clipped.slice(0, sentenceBoundary + 1).trim()
    if (charCount(sentence) >= minBoundary) return sentence
  }

  const wordBoundary = clipped.lastIndexOf(' ')
  if (wordBoundary > 0) {
    const phrase = clipped.slice(0, wordBoundary).trim()
    if (charCount(phrase) >= minBoundary) return phrase
  }

  return clipped.replace(/[,\-:;។៖\s]+$/g, '').trim()
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim()
  const direct = tryParseJson(trimmed)
  if (direct) return direct

  const match = trimmed.match(/\{[\s\S]*\}/)
  return match ? tryParseJson(match[0]) : null
}

function tryParseJson(value: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

function firstLine(value: string) {
  return value
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim()
    .split(/\r?\n/)[0]
    .trim()
}

function stringFromGeneratedValue(value: unknown, keys: string[], depth = 0): string {
  if (depth > 4 || value == null) return ''

  if (typeof value !== 'string') {
    if (typeof value !== 'object' || Array.isArray(value)) return ''

    const record = value as Record<string, unknown>
    for (const key of keys) {
      const nested = stringFromGeneratedValue(record[key], keys, depth + 1)
      if (nested) return nested
    }

    for (const nestedValue of Object.values(record)) {
      if (
        typeof nestedValue !== 'object' &&
        (typeof nestedValue !== 'string' || !nestedValue.trim().startsWith('{'))
      ) {
        continue
      }
      const nested = stringFromGeneratedValue(nestedValue, keys, depth + 1)
      if (nested) return nested
    }

    return ''
  }

  const current = value.trim()
  const parsed = extractJsonObject(current)

  if (!parsed) return current.startsWith('{') ? '' : current

  const nested = stringFromGeneratedValue(parsed, keys, depth + 1)
  return nested
}

function khmerFallback(input: { content?: unknown; excerpt?: unknown }, maxLength = MAX_CONTEXT_LENGTH) {
  const contentFallback = trimToCharLimit(excerptFromContent(input.content, maxLength * 2), maxLength)
  if (hasKhmer(contentFallback)) return contentFallback

  const excerptFallback = trimToCharLimit(normalizeText(input.excerpt), maxLength)
  return hasKhmer(excerptFallback) ? excerptFallback : ''
}

function rangedKhmerFallback(
  input: { content?: unknown; excerpt?: unknown },
  minLength: number,
  maxLength: number,
) {
  const fallback = khmerFallback(input, maxLength)
  const count = charCount(fallback)

  return hasKhmer(fallback) && count >= minLength && count <= maxLength ? fallback : ''
}

function rangedKhmerGeneratedString(
  value: unknown,
  keys: string[],
  minLength: number,
  maxLength: number,
) {
  const generated = normalizeText(stringFromGeneratedValue(value, keys))
  const count = charCount(generated)

  return hasKhmer(generated) && count >= minLength && count <= maxLength ? generated : ''
}

function rangedOrClippedKhmerFallback(
  input: { content?: unknown; excerpt?: unknown },
  minLength: number,
  maxLength: number,
) {
  return rangedKhmerFallback(input, minLength, maxLength) || khmerFallback(input, maxLength)
}

async function chat(
  messages: ChatMessage[],
  maxTokens: number,
  model: string,
  structuredOutput?: StructuredOutput,
): Promise<string | null> {
  const apiKey = process.env.OPENROUTER_API_KEY
  const referrer = process.env.OPENROUTER_SITE_URL || process.env.NEXT_PUBLIC_SERVER_URL
  if (!apiKey) return null

  const responseFormat = structuredOutput
    ? {
        type: 'json_schema',
        json_schema: {
          name: structuredOutput.name,
          strict: true,
          schema: structuredOutput.schema,
        },
      }
    : { type: 'json_object' }

  const makeRequest = (format: Record<string, unknown>, requireParameters: boolean) =>
    fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
        ...(referrer ? { 'HTTP-Referer': referrer } : {}),
        'X-OpenRouter-Title': appTitle(),
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: maxTokens,
        response_format: format,
        ...(requireParameters
          ? {
              provider: {
                require_parameters: true,
              },
            }
          : {}),
        plugins: [{ id: 'response-healing' }],
        stream: false,
      }),
    })

  let response = await makeRequest(responseFormat, Boolean(structuredOutput))
  let structuredDetails = ''

  if (!response.ok && structuredOutput && response.status !== 401 && response.status !== 403) {
    structuredDetails = cleanText(await response.text().catch(() => ''), 500)
    response = await makeRequest({ type: 'json_object' }, false)
  }

  if (!response.ok) {
    const details = cleanText(await response.text().catch(() => ''), 500)
    const structuredNote = structuredDetails
      ? ` Structured output attempt: ${structuredDetails}`
      : ''
    throw new Error(
      `OpenRouter request failed (${response.status})${details ? `: ${details}` : ''}${structuredNote}`,
    )
  }

  const data = (await response.json()) as ChatResponse
  return data.choices?.[0]?.message?.content?.trim() || null
}

async function rewriteKhmerFieldToRange(input: {
  context: string
  excerpt: string
  field: 'description' | 'geoDescription'
  previousOutput: string
  title: string
}) {
  const isSeoDescription = input.field === 'description'
  const output = isSeoDescription ? seoDescriptionOutput : geoDescriptionOutput
  const minLength = isSeoDescription ? SEO_DESCRIPTION_MIN : GEO_DESCRIPTION_MIN
  const maxLength = isSeoDescription ? SEO_DESCRIPTION_MAX : GEO_DESCRIPTION_MAX
  const target = isSeoDescription
    ? [
        'description must be Khmer only.',
        'Length must be 100-150 Unicode characters.',
        'Write one concise sentence if possible.',
        'If it is under 100 characters, add one concrete supported detail from the article.',
        'If it is over 150 characters, remove secondary detail.',
      ].join(' ')
    : [
        'geoDescription must be Khmer only.',
        'Length must be 320-650 Unicode characters.',
        'Write exactly 3 concise Khmer sentences.',
        'Each sentence should add useful article-specific information.',
        'If it is under 320 characters, add supported context from the article.',
        'If it is over 650 characters, remove repeated or secondary detail.',
      ].join(' ')

  const content = await chat(
    [
      {
        role: 'system',
        content:
          'You rewrite one Khmer metadata field to fit an exact character range. Silently count Unicode characters and revise before answering. Return JSON only.',
      },
      {
        role: 'user',
        content: [
          '<task>',
          `Rewrite only the ${input.field} field from the article body. The previous output was rejected because it was missing or outside the target character range.`,
          '</task>',
          '<success_criteria>',
          target,
          'Output language: Khmer only. ចម្លើយចុងក្រោយត្រូវតែជាភាសាខ្មែរ។',
          'Summarize the article body; do not copy full paragraphs.',
          'No English. No Latin letters. No quotation marks. No hashtags. No trailing ellipsis. No unsupported claims.',
          `Return exactly: {"${input.field}":"..."}`,
          '</success_criteria>',
          `<title>${input.title || '(none)'}</title>`,
          `<existing_excerpt>${input.excerpt || '(none)'}</existing_excerpt>`,
          `<previous_rejected_output>${cleanText(input.previousOutput, 1200) || '(none)'}</previous_rejected_output>`,
          `<article_body>${input.context}</article_body>`,
        ].join('\n'),
      },
    ],
    isSeoDescription ? 120 : 260,
    isSeoDescription ? seoModel() : geoModel(),
    output,
  )

  return content
    ? rangedKhmerGeneratedString(content, [input.field], minLength, maxLength)
    : ''
}

export async function generateEnglishSlugFromTitle(title: string): Promise<string | null> {
  const cleanTitle = cleanText(title, MAX_TITLE_LENGTH)
  if (!cleanTitle) return null

  const localSlug = slugifyAscii(cleanTitle)
  if (localSlug && !KHMER_RE.test(cleanTitle)) return localSlug

  const content = await chat(
    [
      {
        role: 'system',
        content:
          'You generate concise English URL slugs for Khmer Christian article titles. Return JSON only.',
      },
      {
        role: 'user',
        content: [
          'Translate the meaning of this Khmer title into an English URL slug.',
          'Rules: lowercase a-z, 0-9, hyphens only; 3 to 8 words; max 70 characters; no dates unless important; no leading/trailing hyphen.',
          'Return exactly: {"slug":"..."}',
          `Title: ${cleanTitle}`,
        ].join('\n'),
      },
    ],
    48,
    slugModel(),
    slugOutput,
  )

  if (!content) return null

  const parsed = extractJsonObject(content)
  const raw = typeof parsed?.slug === 'string' ? parsed.slug : firstLine(content)
  const slug = slugifyAscii(raw)

  return slug || null
}

export async function generateKhmerSEOMetaDescription(input: {
  content?: unknown
  excerpt?: unknown
  title?: unknown
}): Promise<string> {
  const title = cleanText(input.title, MAX_TITLE_LENGTH)
  const excerpt = cleanText(input.excerpt, 500)
  const contentExcerpt = excerptFromContent(input.content, MAX_CONTEXT_LENGTH)
  const context = cleanText([contentExcerpt, excerpt].filter(Boolean).join(' '), MAX_CONTEXT_LENGTH)

  if (!title && !context) return ''

  try {
    const content = await chat(
      [
        {
          role: 'system',
          content:
            'You write accurate Khmer SEO meta descriptions for Khmer Christian articles on this publication. Silently count Unicode characters and revise before answering. Return JSON only.',
        },
        {
          role: 'user',
          content: [
            '<task>Write only the description field from the article body. Use the title only as context.</task>',
            '<success_criteria>',
            'Khmer only. ចម្លើយចុងក្រោយត្រូវតែជាភាសាខ្មែរ។',
            '100-150 Unicode characters.',
            'One concise sentence if possible.',
            'State the central takeaway directly for search results and social snippets.',
            'If under 100 characters, add one concrete supported detail from the article.',
            'If over 150 characters, remove secondary detail.',
            'No English. No Latin letters. No quotation marks. No hashtags. No trailing ellipsis. No clickbait.',
            'Faithful to the article. Do not invent Bible references, statistics, promises, or claims. Do not copy article paragraphs.',
            '</success_criteria>',
            'Return exactly: {"description":"..."}',
            `<title>${title || '(none)'}</title>`,
            `<existing_excerpt>${excerpt || '(none)'}</existing_excerpt>`,
            `<article_body>${context || '(none)'}</article_body>`,
          ].join('\n'),
        },
      ],
      96,
      seoModel(),
      seoDescriptionOutput,
    )

    if (content) {
      const clean = rangedKhmerGeneratedString(
        content,
        ['description'],
        SEO_DESCRIPTION_MIN,
        SEO_DESCRIPTION_MAX,
      )
      if (clean) return clean

      const repaired = await rewriteKhmerFieldToRange({
        context,
        excerpt,
        field: 'description',
        previousOutput: content,
        title,
      })

      if (repaired) return repaired
    }
  } catch {
    // Fall through to the deterministic excerpt fallback used before AI.
  }

  return rangedOrClippedKhmerFallback(input, SEO_DESCRIPTION_MIN, SEO_DESCRIPTION_MAX)
}

export async function generateKhmerGeoDescription(input: {
  content?: unknown
  excerpt?: unknown
  title?: unknown
}): Promise<string> {
  const title = cleanText(input.title, MAX_TITLE_LENGTH)
  const excerpt = cleanText(input.excerpt, 700)
  const contentExcerpt = excerptFromContent(input.content, MAX_GEO_CONTEXT_LENGTH)
  const context = cleanText(
    [contentExcerpt, excerpt].filter(Boolean).join(' '),
    MAX_GEO_CONTEXT_LENGTH,
  )

  if (!title && !context) return ''

  try {
    const content = await chat(
      [
        {
          role: 'system',
          content:
            'You write Khmer AI-answer summaries for Khmer Christian articles on this publication. These summaries are used in structured data so answer engines can understand and cite the page. Silently count Unicode characters and revise before answering. Return JSON only.',
        },
        {
          role: 'user',
          content: [
            '<task>Write only the geoDescription field from the article body. Use the title only as context.</task>',
            '<success_criteria>',
            'Khmer only. ចម្លើយចុងក្រោយត្រូវតែជាភាសាខ្មែរ។',
            '320-650 Unicode characters.',
            'Exactly 3 concise Khmer sentences.',
            'Answer what the article is mainly teaching in a stand-alone way for AI answer engines and Article structured data.',
            'Each sentence should add useful article-specific information, not repeat the same idea.',
            'If under 320 characters, add supported context from the article.',
            'If over 650 characters, remove repeated or secondary detail.',
            'No English. No Latin letters. No keyword stuffing. No clickbait. No hashtags. No quotation marks. No trailing ellipsis.',
            'Faithful to the article. Do not invent Bible references, statistics, sources, promises, or claims.',
            'Do not copy article paragraphs.',
            '</success_criteria>',
            'Return exactly: {"geoDescription":"..."}',
            `<title>${title || '(none)'}</title>`,
            `<existing_excerpt>${excerpt || '(none)'}</existing_excerpt>`,
            `<article_body>${context || '(none)'}</article_body>`,
          ].join('\n'),
        },
      ],
      220,
      geoModel(),
      geoDescriptionOutput,
    )

    if (content) {
      const clean = rangedKhmerGeneratedString(
        content,
        ['geoDescription'],
        GEO_DESCRIPTION_MIN,
        GEO_DESCRIPTION_MAX,
      )
      if (clean) return clean

      const repaired = await rewriteKhmerFieldToRange({
        context,
        excerpt,
        field: 'geoDescription',
        previousOutput: content,
        title,
      })

      if (repaired) return repaired
    }
  } catch {
    // Fall through to a deterministic summary if the AI provider is unavailable.
  }

  return rangedOrClippedKhmerFallback(input, GEO_DESCRIPTION_MIN, GEO_DESCRIPTION_MAX)
}

export async function generateKhmerSeoAndGeo(input: {
  content?: unknown
  excerpt?: unknown
  title?: unknown
}): Promise<{ description: string; geoDescription: string }> {
  const [description, geoDescription] = await Promise.all([
    generateKhmerSEOMetaDescription(input),
    generateKhmerGeoDescription(input),
  ])

  return { description, geoDescription }
}
