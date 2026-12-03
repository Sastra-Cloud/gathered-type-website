import type { CSSProperties } from 'react'

import type { DayPoint, MonthPoint } from './data'
import { fmtDate, formatFull, monthLabel } from './format'

const CHART_WIDTH = 600
const CHART_HEIGHT = 120
const PADDING = 5

export function ViewsArea({ points }: { points: DayPoint[] }) {
  const max = Math.max(...points.map((point) => point.views), 1)
  const baseline = CHART_HEIGHT - PADDING
  const coordinates = points.map(({ views }, index) => ({
    x: PADDING + (index / Math.max(1, points.length - 1)) * (CHART_WIDTH - PADDING * 2),
    y: baseline - (views / max) * (CHART_HEIGHT - PADDING * 2),
  }))
  const path = coordinates.map(({ x, y }) => `${x},${y}`).join(' ')
  const first = coordinates[0]
  const last = coordinates.at(-1)

  return (
    <figure className="editorial-dashboard__chart">
      <figcaption>Daily views · last 30 days</figcaption>
      <svg
        aria-hidden="true"
        className="editorial-dashboard__views"
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        preserveAspectRatio="none"
      >
        {[PADDING, CHART_HEIGHT / 2, baseline].map((y) => (
          <line
            key={y}
            className="editorial-dashboard__chart-grid"
            x1={PADDING}
            y1={y}
            x2={CHART_WIDTH - PADDING}
            y2={y}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {first && last && (
          <>
            <polygon points={`${first.x},${baseline} ${path} ${last.x},${baseline}`} />
            <polyline points={path} vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>
      <div className="editorial-dashboard__axis" aria-hidden="true">
        <span>{fmtDate(points[0]?.date)}</span>
        <span>{fmtDate(points.at(-1)?.date)}</span>
      </div>
      <details className="editorial-dashboard__chart-details">
        <summary>Daily view counts</summary>
        <dl>
          {points.map(({ date, views }) => (
            <div key={date}>
              <dt>
                <time dateTime={date}>{fmtDate(date)}</time>
              </dt>
              <dd>{formatFull(views)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </figure>
  )
}

export function MonthBars({ points }: { points: MonthPoint[] }) {
  const max = Math.max(...points.map((point) => point.count), 1)

  return (
    <figure className="editorial-dashboard__chart">
      <figcaption>Posts per month · last 12 months</figcaption>
      <div className="editorial-dashboard__bars" aria-hidden="true">
        {points.map(({ month, count }) => (
          <div className="editorial-dashboard__month" key={month}>
            <span style={{ '--bar-height': `${(count / max) * 100}%` } as CSSProperties} />
            <small>{monthLabel(month)}</small>
          </div>
        ))}
      </div>
      <details className="editorial-dashboard__chart-details">
        <summary>Monthly publishing counts</summary>
        <dl>
          {points.map(({ month, count }) => (
            <div key={month}>
              <dt>
                <time dateTime={month}>
                  {monthLabel(month)} {month.slice(0, 4)}
                </time>
              </dt>
              <dd>{formatFull(count)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </figure>
  )
}
