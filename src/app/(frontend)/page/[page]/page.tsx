import { notFound, permanentRedirect } from 'next/navigation'

type Props = {
  params: Promise<{ page: string }>
}

function parsePage(value: string) {
  const page = Number(value)
  if (!Number.isInteger(page) || page < 1) notFound()
  return page
}

export default async function LegacyHomePagePagination({ params }: Props) {
  const { page } = await params
  const pageNumber = parsePage(page)

  if (pageNumber === 1) {
    permanentRedirect('/')
  }

  permanentRedirect(`/latest/?page=${pageNumber}`)
}
