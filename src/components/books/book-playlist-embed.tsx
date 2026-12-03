import { message } from '@/i18n'
import { youtubePlaylistEmbedUrl } from '@/lib/books/youtube'

export function BookPlaylistEmbed({
  playlist,
  title,
}: {
  playlist?: null | string
  title: string
}) {
  const src = youtubePlaylistEmbedUrl(playlist)
  if (!src) return null

  return (
    <section className="mt-10" aria-labelledby="book-playlist-heading">
      <h2 id="book-playlist-heading" className="editorial-section-title">
        {message('video')}
      </h2>
      <div className="mt-5 aspect-video overflow-hidden rounded-sm bg-foreground">
        <iframe
          src={src}
          title={`YouTube playlist for ${title}`}
          className="size-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      </div>
    </section>
  )
}
