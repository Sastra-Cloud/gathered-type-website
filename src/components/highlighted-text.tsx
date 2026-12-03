import type { SnippetPart } from '@/utilities/khmerSearch'

const markClass =
  'rounded-[2px] bg-primary/15 px-[0.18em] -mx-[0.04em] font-semibold text-primary decoration-primary/60 underline-offset-2'

export function HighlightedText({
  parts,
  className,
}: {
  parts: SnippetPart[]
  className?: string
}) {
  if (parts.length === 0) return null
  return (
    <span className={className}>
      {parts.map((part, i) =>
        part.match ? (
          <mark key={i} className={markClass}>
            {part.text}
          </mark>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </span>
  )
}
