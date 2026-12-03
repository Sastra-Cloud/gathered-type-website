import { message } from '@/i18n'
function Block({ className = '' }: { className?: string }) {
  return <div className={`bg-muted ${className}`} />
}

function CardSkeleton() {
  return (
    <div>
      <Block className="aspect-[3/2] sm:aspect-[4/3]" />
      <Block className="mt-4 h-4 w-full" />
      <Block className="mt-2 h-4 w-3/4" />
      <Block className="mt-4 h-4 w-28" />
    </div>
  )
}

export function ArchiveLoading({ label = message('loading') }: { label?: string }) {
  return (
    <main
      className="editorial-shell mx-auto animate-pulse py-10 motion-reduce:animate-none xl:py-14"
      aria-label={label}
    >
      <Block className="h-4 w-40" />
      <div className="mt-7 max-w-2xl">
        <Block className="h-3 w-24" />
        <Block className="mt-4 h-11 w-72 max-w-full" />
        <Block className="mt-4 h-5 w-full" />
        <Block className="mt-2 h-5 w-2/3" />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Block className="h-4 w-16" />
        {Array.from({ length: 4 }).map((_, index) => (
          <Block key={index} className="h-9 w-24 rounded" />
        ))}
      </div>
      <div className="mt-10 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-8 xl:gap-y-12 3xl:gap-x-10">
        {Array.from({ length: 12 }).map((_, index) => (
          <CardSkeleton key={index} />
        ))}
      </div>
    </main>
  )
}
