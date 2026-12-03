// Shared constants for the Substack-style social share-image generator.
// Pure values only — safe to import from anywhere (Node jobs, route handlers).

// Portrait 4:5 — matches the Substack share-card reference and reads large in
// the Facebook/Instagram feed.
export const SHARE_IMAGE_WIDTH = 1080
export const SHARE_IMAGE_HEIGHT = 1350

// Final JPEG quality after the satori PNG is re-encoded with sharp.
export const SHARE_IMAGE_JPEG_QUALITY = 88

// Bumping this forces every post's share image to regenerate (the hash that
// gates regeneration folds it in), so tweak it whenever the card design changes.
export const SHARE_IMAGE_LAYOUT_VERSION = 2

// Both the image-generation job and the Facebook/X/Instagram job ride this
// single queue so one extra `jobs:run` curl drains all post-publish side work.
export const SOCIAL_QUEUE = 'social'
export const GENERATE_SHARE_IMAGE_TASK = 'generateShareImage'
export const SOCIAL_PUBLISH_TASK = 'socialPublish'
