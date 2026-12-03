import {
  DEFAULT_EPSILON,
  PHNOM_PENH_OFFSET_HOURS,
  PRIOR_WEIGHT,
  SLOT_MINUTES,
} from './constants'

// Pure, dependency-free scheduling helpers (injectable `rng` for tests).
// Cambodia is UTC+7 with no DST, so PP↔UTC is a fixed offset.

export type SlotStat = { total: number; n: number; mean: number }
export type SlotModel = Record<number, SlotStat>

type Window = { windowStartHour: number; windowEndHour: number }

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n))
}
function hoursInWindow({ windowStartHour, windowEndHour }: Window): number[] {
  const out: number[] = []
  for (let h = windowStartHour; h < windowEndHour; h++) out.push(h)
  return out.length ? out : [windowStartHour]
}
function choice<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)] ?? arr[0]
}
function weightedChoice(items: number[], weights: number[], rng: () => number): number {
  const sum = weights.reduce((a, b) => a + b, 0)
  if (sum <= 0) return choice(items, rng)
  let r = rng() * sum
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]
}

// Aggregate posted logs into per-hour engagement means, Bayesian-smoothed toward
// the global mean so one lucky post doesn't dominate a slot.
export function buildSlotModel(
  logs: Array<{ slotHour?: number | null; engagementScore?: number | null }>,
  win: Window,
): SlotModel {
  const slots: SlotModel = {}
  let globalTotal = 0
  let globalN = 0
  for (const log of logs) {
    const h = log.slotHour
    const s = log.engagementScore
    if (h == null || s == null || h < win.windowStartHour || h >= win.windowEndHour) continue
    const slot = (slots[h] ??= { total: 0, n: 0, mean: 0 })
    slot.total += s
    slot.n += 1
    globalTotal += s
    globalN += 1
  }
  const priorMean = globalN ? globalTotal / globalN : 0
  for (const h of Object.keys(slots).map(Number)) {
    const st = slots[h]
    st.mean = (st.total + priorMean * PRIOR_WEIGHT) / (st.n + PRIOR_WEIGHT)
  }
  return slots
}

// Epsilon-greedy hour choice within the window. Cold start (no data) → random;
// explore with prob ε → random; otherwise weighted-random among the top hours.
export function pickSlotHour(
  model: SlotModel,
  win: Window & { epsilon?: number },
  rng: () => number = Math.random,
): number {
  const inWindow = hoursInWindow(win)
  const observed = Object.keys(model)
    .map(Number)
    .filter((h) => model[h].n >= 1 && h >= win.windowStartHour && h < win.windowEndHour)
  if (observed.length === 0) return choice(inWindow, rng) // cold start
  if (rng() < (win.epsilon ?? DEFAULT_EPSILON)) return choice(inWindow, rng) // explore
  const ranked = observed.sort((a, b) => model[b].mean - model[a].mean).slice(0, 3)
  return weightedChoice(
    ranked,
    ranked.map((h) => Math.max(0.0001, model[h].mean)),
    rng,
  )
}

function ppToUtcMs(y: number, mo: number, day: number, hour: number, minute: number): number {
  return Date.UTC(y, mo, day, hour, minute) - PHNOM_PENH_OFFSET_HOURS * 3_600_000
}
function ppDateParts(ms: number): { y: number; mo: number; day: number } {
  const d = new Date(ms + PHNOM_PENH_OFFSET_HOURS * 3_600_000)
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), day: d.getUTCDate() }
}

// When should the next post fire? At least the per-post spacing from now, at a
// chosen in-window Phnom-Penh hour (learned when adaptive, else random), rolling
// to the next day if today's slot has passed.
export function computeNextEligibleAt(opts: {
  now: number
  postsPerDay: number
  windowStartHour: number
  windowEndHour: number
  adaptiveTiming: boolean
  model: SlotModel
  rng?: () => number
}): Date {
  const rng = opts.rng ?? Math.random
  const winStart = clamp(Math.round(opts.windowStartHour), 0, 23)
  const winEnd = clamp(Math.round(opts.windowEndHour), winStart + 1, 24)
  const win = { windowStartHour: winStart, windowEndHour: winEnd }
  const windowHours = winEnd - winStart
  const perDay = Math.max(1, opts.postsPerDay)
  const minGapMs = (windowHours / perDay) * 3_600_000
  const earliest = opts.now + minGapMs

  const hour = opts.adaptiveTiming
    ? pickSlotHour(opts.model, win, rng)
    : winStart + Math.floor(rng() * windowHours)
  const minute = SLOT_MINUTES * Math.floor(rng() * (60 / SLOT_MINUTES))

  let parts = ppDateParts(earliest)
  for (let i = 0; i < 3; i++) {
    const candidate = ppToUtcMs(parts.y, parts.mo, parts.day, hour, minute)
    if (candidate >= earliest) return new Date(candidate)
    parts = ppDateParts(ppToUtcMs(parts.y, parts.mo, parts.day, 12, 0) + 86_400_000) // next PP day
  }
  return new Date(ppToUtcMs(parts.y, parts.mo, parts.day, hour, minute))
}

// Coarse "is it daytime in Phnom Penh" gate used by the scheduler endpoint so
// nothing fires overnight even if a campaign is overdue.
export function withinDaytimeWindow(now: number, windowStartHour: number, windowEndHour: number): boolean {
  const ppHour = new Date(now + PHNOM_PENH_OFFSET_HOURS * 3_600_000).getUTCHours()
  return ppHour >= windowStartHour && ppHour < windowEndHour
}
