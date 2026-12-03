import type { EvergreenCampaign, EvergreenLog, Post } from '@/payload-types'
import type { AdminViewServerProps } from 'payload'

import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter, SetStepNav } from '@payloadcms/ui'
import Link from 'next/link'
import React from 'react'

import { DEFAULT_WINDOW_END_HOUR, DEFAULT_WINDOW_START_HOUR } from '../../lib/evergreen/constants'
import { buildSlotModel } from '../../lib/evergreen/scheduler'

// Server-rendered evergreen dashboard: one card per campaign showing its status,
// cadence in words, cycle progress, the next scheduled tick, a learned "best
// times" heat strip, and the most recent re-shares with engagement. Everything
// is computed on the server from DB rows (no client state) so the heat-strip
// intensities and timestamps are deterministic and hydration-safe. Time strings
// are pinned to Phnom Penh / en-US (matches SocialResults, avoids React #418).

const TIME_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Phnom_Penh',
})

function resultLabel(key: string): string {
  if (key === 'facebook') return 'Facebook'
  if (key === 'telegram') return 'Telegram'
  return key
}

function fmtWhen(iso?: string | null): string {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  return TIME_FMT.format(t)
}

// 8 → "8am", 13 → "1pm", 0/24 → "12am".
function hourLabel(h: number): string {
  const hh = ((Math.round(h) % 24) + 24) % 24
  const period = hh < 12 ? 'am' : 'pm'
  const display = hh % 12 === 0 ? 12 : hh % 12
  return `${display}${period}`
}

function postTitle(post: EvergreenLog['post']): string {
  if (post && typeof post === 'object') return (post as Post).title || `Post ${(post as Post).id}`
  return `Post ${post}`
}

function postId(post: EvergreenLog['post']): number | null {
  if (post && typeof post === 'object') return (post as Post).id
  return typeof post === 'number' ? post : null
}

function campaignId(c: EvergreenLog['campaign']): number | null {
  if (c && typeof c === 'object') return (c as EvergreenCampaign).id
  return typeof c === 'number' ? c : null
}

// Pull `{ platform: score }` out of the engagement json blob.
function engagementScores(eng: EvergreenLog['engagement']): Array<{ key: string; score: number }> {
  if (!eng || typeof eng !== 'object' || Array.isArray(eng)) return []
  const out: Array<{ key: string; score: number }> = []
  for (const [key, v] of Object.entries(eng as Record<string, unknown>)) {
    if (v && typeof v === 'object' && typeof (v as { score?: unknown }).score === 'number') {
      out.push({ key, score: (v as { score: number }).score })
    }
  }
  return out
}

function permalinks(results: EvergreenLog['results']): Array<{ key: string; permalink: string }> {
  if (!results || typeof results !== 'object' || Array.isArray(results)) return []
  const map = results as Record<string, { permalink?: string }>
  const out: Array<{ key: string; permalink: string }> = []
  for (const key of ['facebook', 'twitter', 'instagram']) {
    const p = map[key]?.permalink
    if (typeof p === 'string' && p) out.push({ key, permalink: p })
  }
  return out
}

const STATUS_PILL: Record<string, string> = {
  posted: 'posted',
  partial: 'pending',
  pending: 'pending',
  failed: 'failed',
}

function CampaignCard({ campaign, logs }: { campaign: EvergreenCampaign; logs: EvergreenLog[] }) {
  const enabled = campaign.enabled === true
  const winStart = campaign.windowStartHour ?? DEFAULT_WINDOW_START_HOUR
  const winEnd = campaign.windowEndHour ?? DEFAULT_WINDOW_END_HOUR
  const adaptive = campaign.adaptiveTiming !== false
  const poolSize = campaign.poolSize ?? 0
  const postedThisCycle = campaign.postedThisCycle ?? 0
  const progress = poolSize > 0 ? Math.min(100, Math.round((postedThisCycle / poolSize) * 100)) : 0

  const cadence = `~${campaign.postsPerDay}/day · ${hourLabel(winStart)}–${hourLabel(winEnd)} · ${
    adaptive ? 'learning on' : 'even spacing'
  }`

  // Heat strip: learned mean engagement per in-window hour, normalized to the
  // best hour. Empty until collectEngagement has scored some posts → cold start.
  const model = buildSlotModel(
    logs.map((l) => ({ slotHour: l.slotHour, engagementScore: l.engagementScore })),
    { windowStartHour: winStart, windowEndHour: winEnd },
  )
  const hours: number[] = []
  for (let h = winStart; h < winEnd; h++) hours.push(h)
  const maxMean = Math.max(0, ...hours.map((h) => model[h]?.mean ?? 0))
  const hasLearning = maxMean > 0

  const recent = logs.slice(0, 5)

  return (
    <div className="evergreen-card">
      <div className="evergreen-card__header">
        <Link className="evergreen-card__name" href={`/admin/collections/evergreen-campaigns/${campaign.id}`}>
          {campaign.name}
        </Link>
        <span className={`status-pill status-pill--${enabled ? 'posted' : 'neutral'}`}>
          <span className="status-pill__dot" />
          {enabled ? 'Active' : 'Paused'}
        </span>
      </div>

      <div className="evergreen-card__cadence">{cadence}</div>

      <div className="evergreen-card__section">
        <div className="evergreen-card__row">
          <span className="evergreen-card__label">Cycle {campaign.currentCycle ?? 1}</span>
          <span className="evergreen-card__value tabular">
            {poolSize > 0 ? `${postedThisCycle} of ${poolSize} posted` : 'No eligible articles yet'}
          </span>
        </div>
        <div className="evergreen-progress" role="presentation">
          <div className="evergreen-progress__bar" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="evergreen-card__section">
        <div className="evergreen-card__row">
          <span className="evergreen-card__label">Next</span>
          <span className="evergreen-card__value tabular">
            {!enabled
              ? 'Paused'
              : campaign.nextEligibleAt
                ? fmtWhen(campaign.nextEligibleAt)
                : 'When the window next opens'}
          </span>
        </div>
        {enabled ? (
          <div className="evergreen-card__muted">
            A random eligible article · Make: Facebook, Telegram
          </div>
        ) : null}
      </div>

      <div className="evergreen-card__section">
        <div className="evergreen-card__label">Best times</div>
        <div className="evergreen-heat" aria-hidden="true">
          {hours.map((h) => {
            const mean = model[h]?.mean ?? 0
            const intensity = hasLearning ? mean / maxMean : 0
            const alpha = hasLearning ? 0.08 + intensity * 0.77 : 0.05
            return (
              <div
                key={h}
                className="evergreen-heat__cell"
                style={{ backgroundColor: `rgba(207, 76, 40, ${alpha.toFixed(3)})` }}
                title={`${hourLabel(h)}${hasLearning ? ` · score ${mean.toFixed(1)}` : ''}`}
              >
                <span className="evergreen-heat__label">{hourLabel(h)}</span>
              </div>
            )
          })}
        </div>
        {!hasLearning ? (
          <div className="evergreen-card__muted">
            {adaptive
              ? 'Gathering data — times are random for now.'
              : 'Even spacing — learning is off for this campaign.'}
          </div>
        ) : null}
      </div>

      {recent.length > 0 ? (
        <div className="evergreen-card__section">
          <div className="evergreen-card__label">Recent</div>
          <table className="social-results evergreen-recent">
            <tbody>
              {recent.map((log) => {
                const pid = postId(log.post)
                const scores = engagementScores(log.engagement)
                const links = permalinks(log.results)
                const modifier = STATUS_PILL[log.status ?? ''] ?? 'neutral'
                return (
                  <tr key={log.id} className="social-results__row">
                    <td className="evergreen-recent__title">
                      {pid ? (
                        <Link href={`/admin/collections/posts/${pid}`}>{postTitle(log.post)}</Link>
                      ) : (
                        postTitle(log.post)
                      )}
                    </td>
                    <td>
                      <span className={`status-pill status-pill--${modifier}`}>
                        <span className="status-pill__dot" />
                        {log.status ?? 'pending'}
                      </span>
                    </td>
                    <td className="evergreen-recent__engagement tabular">
                      {log.engagementCollectedAt ? (
                        scores.length > 0 ? (
                          scores.map((s) => `${resultLabel(s.key)} ${s.score}`).join(' · ')
                        ) : (
                          <span className="social-results__note">no signal</span>
                        )
                      ) : (
                        <span className="social-results__note">gathering…</span>
                      )}
                    </td>
                    <td>
                      {links.map((l) => (
                        <a
                          key={l.key}
                          href={l.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="social-results__link evergreen-recent__link"
                        >
                          {resultLabel(l.key)}
                        </a>
                      ))}
                    </td>
                    <td className="social-results__time">{fmtWhen(log.postedAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}

export async function EvergreenDashboardView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const {
    req,
    req: { payload, user },
  } = initPageResult

  const campaignsRes = user
    ? await payload.find({
        collection: 'evergreen-campaigns',
        depth: 0,
        limit: 100,
        overrideAccess: false,
        req,
        sort: ['-enabled', 'name'],
      })
    : null

  const campaigns = campaignsRes?.docs ?? []

  // One log query for all campaigns, grouped in memory (no N+1).
  const byCampaign = new Map<number, EvergreenLog[]>()
  if (campaigns.length > 0) {
    const logsRes = await payload.find({
      collection: 'evergreen-log',
      depth: 1,
      limit: 1000,
      overrideAccess: false,
      req,
      sort: '-postedAt',
      where: { campaign: { in: campaigns.map((c) => c.id) } },
    })
    for (const log of logsRes.docs) {
      const cid = campaignId(log.campaign)
      if (cid == null) continue
      const arr = byCampaign.get(cid) ?? []
      arr.push(log)
      byCampaign.set(cid, arr)
    }
  }

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={payload}
      permissions={initPageResult.permissions}
      searchParams={searchParams}
      user={user || undefined}
      visibleEntities={initPageResult.visibleEntities}
    >
      <Gutter>
        <SetStepNav nav={[{ label: 'Evergreen' }]} />
        <div className="evergreen-view">
          <div className="evergreen-view__header">
            <h1>Evergreen</h1>
            <p>
              Set-and-forget rotations that keep re-sharing your older articles to social. Each
              campaign posts a random eligible article per slot, never repeating until the whole
              pool has cycled.
            </p>
          </div>

          {!user ? (
            <p>You must be logged in to view evergreen campaigns.</p>
          ) : campaigns.length === 0 ? (
            <div className="evergreen-view__empty">
              <p>No campaigns yet.</p>
              <Link
                className="btn btn--style-primary"
                href="/admin/collections/evergreen-campaigns/create"
              >
                Create a campaign
              </Link>
            </div>
          ) : (
            <div className="evergreen-view__grid">
              {campaigns.map((campaign) => (
                <CampaignCard
                  key={campaign.id}
                  campaign={campaign}
                  logs={byCampaign.get(campaign.id) ?? []}
                />
              ))}
            </div>
          )}
        </div>
      </Gutter>
    </DefaultTemplate>
  )
}
