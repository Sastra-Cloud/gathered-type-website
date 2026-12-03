import type { SiteIdentity } from '../site-identity'
import { createCanvas, loadImage, Path2D, type SKRSContext2D } from '@napi-rs/canvas'

import { loadDefaultBackground, loadLogoVector, registerShareFonts, SHARE_FONT_FAMILY } from './assets'
import {
  SHARE_IMAGE_HEIGHT,
  SHARE_IMAGE_JPEG_QUALITY,
  SHARE_IMAGE_WIDTH,
} from './constants'
import { clampTitle, computeTitleStyle } from './title-sizing'

type BuildInput = {
  title: string
  brand: SiteIdentity
  logoSource?: Buffer | null
  // Raw bytes of the featured image. When omitted/unreadable we fall back to
  // the site-wide default OG banner so a branded card is always produced.
  backgroundSource?: Buffer | null
}

type Logger = { warn: (msg: string) => void }

const PAD_X = 72
const LABEL_SIZE = 36
const LOGO_WIDTH = 104
const LABEL_BASELINE_FROM_BOTTOM = 88
const TITLE_GAP_ABOVE_LABEL = 52

const OPENING_PUNCTUATION_RE = /^(?:\p{Ps}|\p{Pi})+$/u
const TRAILING_PUNCTUATION_RE = /^(?:\p{Pe}|\p{Pf}|\p{Po})+$/u
const WHITESPACE_RE = /^\s+$/u

function titleWrapTokens(text: string): string[] {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' })
  const rawTokens = Array.from(segmenter.segment(text), (s) => s.segment)
  const tokens: string[] = []
  let prefix = ''

  for (const rawToken of rawTokens) {
    if (!rawToken) continue

    if (WHITESPACE_RE.test(rawToken)) {
      if (prefix) {
        prefix += rawToken
      } else if (tokens.length > 0) {
        tokens[tokens.length - 1] += rawToken
      }
      continue
    }

    if (OPENING_PUNCTUATION_RE.test(rawToken)) {
      prefix += rawToken
      continue
    }

    if (!prefix && TRAILING_PUNCTUATION_RE.test(rawToken) && tokens.length > 0) {
      tokens[tokens.length - 1] += rawToken
      continue
    }

    tokens.push(prefix + rawToken)
    prefix = ''
  }

  if (prefix) {
    if (tokens.length > 0) tokens[tokens.length - 1] += prefix
    else tokens.push(prefix)
  }

  return tokens
}

// Word-aware line wrapping that works for Khmer (which has no spaces). Intl.Segmenter
// gives dictionary-based word boundaries for Khmer and normal word boundaries for
// Latin, so we never split a Khmer cluster and Latin words stay intact. Punctuation
// tokens are glued to their neighboring word so a card never strands "(" or "?"
// on its own line.
function wrapLines(
  ctx: SKRSContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const tokens = titleWrapTokens(text)
  const lines: string[] = []
  let current = ''

  for (const token of tokens) {
    const trial = current + token
    if (current === '' || ctx.measureText(trial).width <= maxWidth) {
      current = trial
    } else {
      lines.push(current.trim())
      current = token.trimStart()
      if (lines.length >= maxLines) {
        current = ''
        break
      }
    }
  }
  if (current.trim() && lines.length < maxLines) lines.push(current.trim())
  return lines
}

// Render the share card to a JPEG Buffer using @napi-rs/canvas (Skia). Returns
// null on any failure so callers degrade gracefully (no card rather than a
// broken publish).
export async function buildShareImageBuffer(
  { title, brand, backgroundSource, logoSource }: BuildInput,
  logger?: Logger,
): Promise<Buffer | null> {
  try {
    registerShareFonts()

    const W = SHARE_IMAGE_WIDTH
    const H = SHARE_IMAGE_HEIGHT
    const canvas = createCanvas(W, H)
    const ctx = canvas.getContext('2d')
    // @napi-rs/canvas defaults to low-quality smoothing, which aliases the
    // downscaled logo + photo. Force high-quality resampling.
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    // A customized installation without artwork gets a solid backdrop.
    ctx.fillStyle = brand.accent || '#343434'
    ctx.fillRect(0, 0, W, H)
    let image
    if (backgroundSource) {
      try {
        image = await loadImage(backgroundSource)
      } catch {
        logger?.warn('[share-image] could not decode featured image')
      }
    }
    if (!image && brand.bundledBrand) image = await loadImage(await loadDefaultBackground())
    if (image) {
      const scale = Math.max(W / image.width, H / image.height)
      const dw = image.width * scale
      const dh = image.height * scale
      ctx.drawImage(image, (W - dw) / 2, (H - dh) / 2, dw, dh)
    }

    // Strong, tall dark gradient anchored to the bottom so the white title +
    // label + logo stay legible over any photo — even bright ones.
    const gradTop = H * 0.3
    const gradient = ctx.createLinearGradient(0, H, 0, gradTop)
    gradient.addColorStop(0, 'rgba(0,0,0,0.88)')
    gradient.addColorStop(0.45, 'rgba(0,0,0,0.62)')
    gradient.addColorStop(0.8, 'rgba(0,0,0,0.28)')
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, gradTop, W, H - gradTop)

    const labelBaseline = H - LABEL_BASELINE_FROM_BOTTOM
    ctx.textBaseline = 'alphabetic'

    // Site name (bottom-left).
    ctx.font = `400 ${LABEL_SIZE}px "${SHARE_FONT_FAMILY.sans}"`
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.fillText(brand.name, PAD_X, labelBaseline, W - 2 * PAD_X - LOGO_WIDTH - 24)

    // Logo (bottom-right) — drawn as a VECTOR fill (parsed from the SVG on disk)
    // so Skia anti-aliases it at full resolution; vertically centered on the
    // label row. white fill, nonzero winding.
    try {
      if (logoSource) {
        const logo = await loadImage(logoSource)
        const scale = LOGO_WIDTH / Math.max(logo.width, logo.height)
        const w = logo.width * scale
        const h = logo.height * scale
        ctx.drawImage(logo, W - PAD_X - w, labelBaseline - LABEL_SIZE * 0.34 - h / 2, w, h)
      } else if (brand.bundledBrand && !brand.logo) {
        const { paths, vbW, vbH } = await loadLogoVector()
        const logoH = LOGO_WIDTH * (vbH / vbW)
        const logoX = W - PAD_X - LOGO_WIDTH
        const logoY = labelBaseline - LABEL_SIZE * 0.34 - logoH / 2
        ctx.save()
        ctx.translate(logoX, logoY)
        ctx.scale(LOGO_WIDTH / vbW, logoH / vbH)
        ctx.fillStyle = '#ffffff'
        for (const d of paths) ctx.fill(new Path2D(d))
        ctx.restore()
      }
    } catch (error) {
      logger?.warn(
        `[share-image] logo render failed: ${error instanceof Error ? error.message : String(error)}`,
      )
    }

    // Title (display stack: Lilita One Latin → Bayon Khmer), wrapped + clamped,
    // stacked upward from just above the label row.
    const style = computeTitleStyle(title)
    const text = clampTitle(title, style.maxChars)
    ctx.font = `400 ${style.fontSize}px "${SHARE_FONT_FAMILY.display}", "${SHARE_FONT_FAMILY.khmer}", "${SHARE_FONT_FAMILY.sans}"`
    ctx.fillStyle = '#ffffff'
    const lines = wrapLines(ctx, text, W - PAD_X * 2, style.maxLines)
    const lineHeight = style.fontSize * style.lineHeight
    const lastBaseline = labelBaseline - LABEL_SIZE - TITLE_GAP_ABOVE_LABEL
    for (let i = 0; i < lines.length; i++) {
      const fromBottom = lines.length - 1 - i
      ctx.fillText(lines[i], PAD_X, lastBaseline - fromBottom * lineHeight)
    }

    return await canvas.encode('jpeg', SHARE_IMAGE_JPEG_QUALITY)
  } catch (error) {
    logger?.warn(
      `[share-image] render failed: ${error instanceof Error ? error.message : String(error)}`,
    )
    return null
  }
}
