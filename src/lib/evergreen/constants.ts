// Shared constants for the evergreen recycler. Pure values — safe to import anywhere.

export const EVERGREEN_QUEUE = 'evergreen'
export const EVERGREEN_PUBLISH_TASK = 'evergreenPublish'
export const COLLECT_ENGAGEMENT_TASK = 'collectEngagement'

// Cambodia (Asia/Phnom_Penh) is UTC+7 with no DST, so a fixed offset is exact.
export const PHNOM_PENH_OFFSET_HOURS = 7

// Default daytime posting window (Phnom Penh local hours) + adaptive-timing knobs.
export const DEFAULT_WINDOW_START_HOUR = 8
export const DEFAULT_WINDOW_END_HOUR = 20
export const DEFAULT_EPSILON = 0.2 // explore prob for the engagement learner
export const SLOT_MINUTES = 30 // matches the 30-min cron grain
export const PRIOR_WEIGHT = 2 // Bayesian smoothing weight for slot means

// Wait this long after a post before collecting its engagement (within 24–48h).
export const COLLECT_ENGAGEMENT_DELAY_HOURS = 36
