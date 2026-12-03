import { message } from '@/i18n'
import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="editorial-shell px-6 py-16">
      <h1 className="text-4xl font-normal">{message('bookNotFound')}</h1>
      <p className="mt-4 max-w-xl text-muted-foreground">
        {message('bookNotFoundDescription')}
      </p>
      <Link
        href="/resources/"
        className="mt-6 inline-flex bg-primary px-4 py-3 font-sans text-sm font-medium text-primary-foreground"
      >
        {message('viewResources')}
      </Link>
    </main>
  )
}
