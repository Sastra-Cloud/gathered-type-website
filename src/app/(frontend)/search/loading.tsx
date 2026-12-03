import { message } from '@/i18n'
import { ArchiveLoading } from '@/components/archive-loading'

export default function Loading() {
  return <ArchiveLoading label={message('loadingSearch')} />
}
