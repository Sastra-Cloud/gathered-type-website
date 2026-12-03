'use client'

import { ArchiveError } from '@/components/archive-error'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <ArchiveError reset={reset} />
}
