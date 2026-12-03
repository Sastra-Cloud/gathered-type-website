import { message } from '@/i18n'
import Link from 'next/link'

import { tagPath } from '@/lib/urls'

export type CategoryTopic = {
  count: number
  name: string
  slug: string
}

type Props = {
  categoryName: string
  topics: CategoryTopic[]
}

export function CategoryTopics({ categoryName, topics }: Props) {
  const visible = topics.filter((topic) => topic.count > 0 && topic.slug && topic.name)
  if (visible.length === 0) return null

  return (
    <nav
      aria-labelledby="category-topics-heading"
      className="mt-10 border-y border-border/60 py-6"
    >
      <div className="flex items-center gap-3">
        <h2 id="category-topics-heading" className="editorial-section-title">
          {message('topicsIn', categoryName)}
        </h2>
        <div className="h-1 flex-1 bg-primary" />
      </div>
      <ul className="mt-5 flex flex-wrap gap-2">
        {visible.map((topic) => (
          <li key={topic.slug}>
            <Link
              href={tagPath(topic.slug)}
              className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-background px-4 py-2 font-sans text-sm leading-none text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <span>{topic.name}</span>
              <span className="font-label text-xs tracking-normal text-muted-foreground transition-colors group-hover:text-primary-foreground/85">
                {topic.count}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
