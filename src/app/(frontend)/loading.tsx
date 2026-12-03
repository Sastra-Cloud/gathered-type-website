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

export default function HomeLoading() {
  return (
    <main
      className="editorial-shell mx-auto animate-pulse py-10 motion-reduce:animate-none xl:py-14 2xl:py-16"
      aria-label={message('loading')}
    >
      <section className="relative grid min-h-[430px] overflow-hidden lg:grid-cols-[2fr_1fr] xl:min-h-[500px] 2xl:min-h-[560px] 3xl:min-h-[620px]">
        <div className="absolute left-5 top-0 z-10 bg-background px-5 py-4 shadow-sm">
          <Block className="h-6 w-32" />
        </div>
        <Block className="min-h-[430px] xl:min-h-[500px] 2xl:min-h-[560px] 3xl:min-h-[620px]" />
        <div className="grid gap-px sm:grid-cols-2 lg:grid-cols-1">
          <Block className="min-h-[215px] xl:min-h-[250px] 2xl:min-h-[280px] 3xl:min-h-[310px]" />
          <Block className="min-h-[215px] xl:min-h-[250px] 2xl:min-h-[280px] 3xl:min-h-[310px]" />
        </div>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-3 xl:gap-6 2xl:gap-7">
        {Array.from({ length: 3 }).map((_, index) => (
          <CardSkeleton key={index} />
        ))}
      </section>

      <section className="mt-10 xl:mt-12">
        <div className="flex items-center gap-3 border-b border-border pb-3">
          <Block className="h-7 w-32" />
          <div className="h-px flex-1 bg-border" />
        </div>
        <div className="mt-6 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-x-8 xl:gap-y-12 3xl:gap-x-10">
          {Array.from({ length: 12 }).map((_, index) => (
            <CardSkeleton key={index} />
          ))}
        </div>
        <div className="mt-12 border-t border-border pt-8">
          <Block className="h-14 w-full rounded-[var(--radius)]" />
        </div>
      </section>
    </main>
  )
}
