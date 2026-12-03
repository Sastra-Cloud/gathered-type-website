import { message } from '@/i18n'
function Block({ className = '' }: { className?: string }) {
  return <div className={`rounded-sm bg-muted ${className}`} />
}

export default function RootContentLoading() {
  return (
    <div
      className="editorial-shell mx-auto grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start lg:gap-[72px] xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-[80px] 2xl:grid-cols-[minmax(0,1fr)_400px] 2xl:gap-[100px] 3xl:grid-cols-[minmax(0,1fr)_440px] 3xl:gap-[140px]"
      aria-label={message('loadingArticle')}
    >
      <article className="min-w-0 animate-pulse motion-reduce:animate-none">
        <Block className="h-4 w-20" />
        <div className="mt-8 space-y-4">
          <Block className="h-4 w-72 max-w-full" />
          <Block className="h-12 w-full" />
          <Block className="h-12 w-5/6" />
          <Block className="h-6 w-4/5" />
          <div className="flex gap-2 pt-1">
            <Block className="h-8 w-24" />
            <Block className="h-8 w-28" />
          </div>
        </div>
        <Block className="mt-8 h-10 w-full" />
        <Block className="mt-10 aspect-video w-full" />
        <div className="mt-12 space-y-4">
          <Block className="h-5 w-full" />
          <Block className="h-5 w-full" />
          <Block className="h-5 w-11/12" />
          <Block className="h-5 w-full" />
          <Block className="h-5 w-4/5" />
        </div>
      </article>

      <aside className="animate-pulse motion-reduce:animate-none">
        <div className="pt-1">
          <Block className="mx-auto h-4 w-32" />
          <div className="mt-7 grid gap-7">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-3">
                <Block className="aspect-[16/10] w-full" />
                <Block className="mx-auto h-4 w-4/5" />
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  )
}
