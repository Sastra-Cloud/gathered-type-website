export const SCHEDULE_INTERVAL_MINUTES = 30

export function snapToHalfHour(value: Date) {
  const interval = SCHEDULE_INTERVAL_MINUTES * 60 * 1000
  return new Date(Math.round(value.getTime() / interval) * interval)
}
