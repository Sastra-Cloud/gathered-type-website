export type StrapiPagination = {
  page: number
  pageCount: number
  pageSize: number
  total: number
}

export type StrapiList<T> = {
  data: T[]
  meta: {
    pagination: StrapiPagination
  }
}

export type StrapiSingle<T> = {
  data: T
}

export type BookAuthor = {
  documentId: string
  name?: null | string
}

export type BookCategory = {
  documentId?: null | string
  id: number
  name?: null | string
  name_en?: null | string
  publishedAt?: null | string
}

export type BookTag = {
  documentId: string
  name?: null | string
}

export type BookAssetFormat = {
  height?: null | number
  url?: null | string
  width?: null | number
}

export type BookAsset = {
  documentId?: null | string
  formats?: null | {
    medium?: null | BookAssetFormat
    small?: null | BookAssetFormat
    thumbnail?: null | BookAssetFormat
  }
  height?: null | number
  mime?: null | string
  url?: null | string
  width?: null | number
}

export type BookChapter = {
  audio_file?: null | BookAsset
  audio_url?: null | string
  documentId: string
  duration?: null | string
  id: number
  title?: null | string
}

export type Book = {
  authors?: null | BookAuthor[]
  categories?: null | BookCategory[]
  chapters?: null | BookChapter[]
  cover?: null | BookAsset
  description?: null | string
  description_en?: null | string
  documentId: string
  duration?: null | string
  ebook?: null | BookAsset
  id: number
  is_featured?: null | boolean
  is_new_arrival?: null | boolean
  num_chapters?: null | number
  publishedAt?: null | string
  purchase_url?: null | string
  subtitle?: null | string
  tags?: null | BookTag[]
  title?: null | string
  updatedAt?: null | string
  views?: null | string
  youtube_playlist?: null | string
}

export type BookList = StrapiList<Book>
