import { test, expect } from '@playwright/test'
import { NEWSLETTER_COPY as copy } from '../src/lib/ghost-newsletter'

const url = process.env.NEWSLETTER_SITE_URL
const article = process.env.NEWSLETTER_ARTICLE_URL

test.beforeEach(async ({ page }) => {
  test.skip(!url, 'Set NEWSLETTER_SITE_URL to a running build')
  await page.route("https://challenges.cloudflare.com/turnstile/**", route => route.fulfill({
    contentType: "application/javascript",
    body: `let sequence = 0;
      window.turnstile = {
        render: (_, options) => {
          const id = String(++sequence);
          queueMicrotask(() => options.callback(options.action + '-' + id));
          return id;
        }, remove: () => {}, ready: fn => fn()
      };
      window[new URL(document.currentScript.src).searchParams.get('onload')]();`,
  }))
  // Catch every newsletter endpoint before navigation. No test sends real email.
  await page.route('**/members/api/**', route => route.fulfill({ status: 503, body: '' }))
  await page.route('https://newsletter.example.invalid/**', route => route.abort())
})

test('footer form validates locally, retries safely and confirms once', async ({ page }) => {
  let attempts = 0
  let tokens = 0
  let payload: Record<string, unknown> | undefined
  let signupURL = ''
  let complete: (() => void) | undefined
  await page.route('**/members/api/integrity-token/', route => {
    tokens++
    return route.fulfill({ body: 'test-integrity-token' })
  })
  await page.route('**/members/api/send-magic-link/', async route => {
    expect(route.request().headers()['x-newsletter-verification']).toBe('newsletter_signup-' + (attempts + 1))
    signupURL = route.request().url()
    payload = route.request().postDataJSON()
    attempts++
    if (attempts === 1) return route.fulfill({ status: 503, body: 'English private upstream diagnostic' })
    await new Promise<void>(resolve => { complete = resolve })
    await route.fulfill({ status: 200, body: '' })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url!)
  const section = page.locator('#newsletter')
  const input = section.getByRole('textbox', { name: copy.email })
  const button = section.getByRole('button')
  await section.scrollIntoViewIfNeeded()
  await expect(input).toBeEnabled()
  await expect(input).toHaveAttribute('placeholder', copy.email)
  await expect(button).toHaveText(copy.submit)
  await expect(section.locator('a,iframe')).toHaveCount(0)
  await button.click()
  await expect(section.getByRole('alert')).toHaveText(copy.required)
  await expect(input).toBeFocused()
  await input.fill('invalid-address')
  await button.click()
  await expect(section.getByRole('alert')).toHaveText(copy.invalid)
  expect(tokens).toBe(0)
  await input.fill('newsletter-test@example.test')
  await button.click()
  await expect(section.getByRole('alert')).toHaveText(copy.unavailable)
  await expect(input).toHaveValue('newsletter-test@example.test')
  await expect(button).toHaveText(copy.retry)
  await button.click()
  await expect(button).toBeDisabled()
  await expect(button).toHaveText(copy.sending)
  // Even an Enter submission while the request is pending cannot duplicate it.
  await input.press('Enter')
  await expect.poll(() => Boolean(complete)).toBe(true)
  complete!()
  await expect(section.getByRole('status')).toContainText(copy.successTitle)
  await expect(section.getByRole('status')).toContainText(copy.successDescription)
  await expect(section.locator('form')).toHaveCount(0)
  expect(tokens).toBe(2)
  expect(attempts).toBe(2)
  expect(new URL(signupURL).origin).toBe(new URL(url!).origin)
  expect(payload).toEqual({ email: 'newsletter-test@example.test', emailType: 'signup', integrityToken: 'test-integrity-token' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('rate limits have Khmer feedback and keep the address for retry', async ({ page }) => {
  await page.route('**/members/api/integrity-token/', route => route.fulfill({ status: 429, body: 'Too many requests' }))
  await page.goto(url!)
  const section = page.locator('#newsletter')
  const input = section.getByRole('textbox')
  await expect(input).toBeEnabled()
  await input.fill('reader@example.test')
  await section.getByRole('button').click()
  await expect(section.getByRole('alert')).toHaveText(copy.rateLimited)
  await expect(input).toHaveValue('reader@example.test')
})

test('inline form fits the article at desktop, tablet and phone sizes with unique accessible labels', async ({ page }) => {
  test.skip(!article, 'Set NEWSLETTER_ARTICLE_URL to a long article')
  await page.goto(article!)
  const inline = page.locator('[data-newsletter-placement=article]')
  const footer = page.locator('#newsletter')
  await expect(inline).toHaveCount(1)
  await expect(footer).toHaveCount(1)
  expect(await inline.getByRole('textbox').getAttribute('id')).not.toBe(await footer.getByRole('textbox').getAttribute('id'))
  await expect(inline.locator('a,iframe')).toHaveCount(0)
  await expect(inline.getByRole('textbox')).toHaveAccessibleName(copy.email)
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 })
    await inline.scrollIntoViewIfNeeded()
    await expect(inline.getByRole('textbox')).toBeVisible()
    await expect(inline.getByRole('button')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const bounds = await inline.boundingBox()
    for (const control of [inline.getByRole('textbox'), inline.getByRole('button')]) {
      const box = await control.boundingBox()
      expect(box!.x).toBeGreaterThanOrEqual(bounds!.x)
      expect(box!.x + box!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width)
      expect(box!.height).toBeGreaterThanOrEqual(44)
    }
    const heading = inline.getByRole('heading')
    expect(await heading.evaluate(el => getComputedStyle(el).fontWeight)).toBe('400')
    expect(await heading.evaluate(el => getComputedStyle(el, '::before').display)).toBe('none')
    await page.screenshot({ path: `test-results/newsletter-inline-${width}.png` })
    await footer.scrollIntoViewIfNeeded()
    await page.screenshot({ path: `test-results/newsletter-footer-${width}.png` })
  }
  const continuation = page.locator('.article-continuation')
  await expect(continuation).toHaveCount(1)
  expect(await continuation.locator('p').first().evaluate(el => getComputedStyle(el).fontSize)).toBe(await continuation.evaluate(el => getComputedStyle(el).fontSize))
})

test('without JavaScript the form explains the requirement in Khmer and cannot leak an address into the URL', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.route('**/members/api/**', route => route.abort())
  await page.goto(url!)
  const section = page.locator('#newsletter')
  await expect(section.getByRole('textbox')).toBeDisabled()
  await expect(section.getByRole('button')).toBeDisabled()
  await expect(section.locator('noscript p')).toHaveText(copy.noScript)
  await expect(section.locator('noscript p')).toBeVisible()
  await expect(section.locator('form')).toHaveAttribute('method', 'post')
  expect(new URL(page.url()).search).toBe('')
  await context.close()
})

test('article and footer submit independent newsletter challenges', async ({ page }) => {
  test.skip(!article, 'Set NEWSLETTER_ARTICLE_URL to a long article')
  const received: string[] = []
  await page.route('**/members/api/integrity-token/', route => route.fulfill({ body: 'fixture' }))
  await page.route('**/members/api/send-magic-link/', route => {
    received.push(route.request().headers()['x-newsletter-verification'])
    return route.fulfill({ status: 200, body: '' })
  })
  await page.goto(article!)
  for (const placement of ['article', 'footer']) {
    const form = page.locator(`[data-newsletter-placement="${placement}"]`)
    await form.getByRole('textbox').fill(placement + '@example.test')
    await form.getByRole('button').click()
    await expect(form.getByRole('status')).toContainText(copy.successTitle)
  }
  expect(received).toEqual(['newsletter_signup-1', 'newsletter_signup-2'])
})
