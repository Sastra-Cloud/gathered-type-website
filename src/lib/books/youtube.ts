const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{10,}$/

function cleanPlaylistId(value: string) {
  const trimmed = value.trim()
  return PLAYLIST_ID_RE.test(trimmed) ? trimmed : null
}

export function youtubePlaylistEmbedUrl(value: null | string | undefined) {
  if (!value) return null

  const rawId = cleanPlaylistId(value)
  if (rawId) return `https://www.youtube-nocookie.com/embed/videoseries?list=${rawId}`

  try {
    const url = new URL(value)
    const host = url.hostname.replace(/^www\./, '')
    const isYoutube =
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'

    if (!isYoutube) return null

    const id = url.searchParams.get('list')
    const cleanId = id ? cleanPlaylistId(id) : null
    return cleanId ? `https://www.youtube-nocookie.com/embed/videoseries?list=${cleanId}` : null
  } catch {
    return null
  }
}
