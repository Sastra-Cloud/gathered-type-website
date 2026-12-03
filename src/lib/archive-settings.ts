import config from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

export type ArchiveLayout = 'grid' | 'list'

export type ArchiveSettings = {
  defaultLayout: ArchiveLayout
  paginationMode: 'loadMore' | 'pagination'
  postsPerPage: number
  showFeaturedStrip: boolean
  showSidebar: boolean
  showSortFilters: boolean
  sidebarModules: string[]
}

type ArchiveSettingsGlobal = {
  defaultLayout?: ArchiveLayout | null
  paginationMode?: 'loadMore' | 'pagination' | null
  postsPerPage?: null | number
  showFeaturedStrip?: boolean | null
  showSidebar?: boolean | null
  showSortFilters?: boolean | null
  sidebarModules?: null | string[]
}

const defaultArchiveSettings: ArchiveSettings = {
  defaultLayout: 'grid',
  paginationMode: 'pagination',
  postsPerPage: 12,
  showFeaturedStrip: true,
  showSidebar: true,
  showSortFilters: true,
  sidebarModules: ['recent', 'popular'],
}

function boundedPostsPerPage(value: null | number | undefined) {
  if (!value || !Number.isFinite(value)) return defaultArchiveSettings.postsPerPage
  return Math.min(24, Math.max(3, Math.floor(value)))
}

export const findArchiveSettings = cache(
  async function findArchiveSettings(): Promise<ArchiveSettings> {
    const payload = await getPayload({ config })

    try {
      const settings = (await payload.findGlobal({
        slug: 'archiveSettings',
        depth: 0,
      } as never)) as ArchiveSettingsGlobal

      return {
        defaultLayout: settings.defaultLayout || defaultArchiveSettings.defaultLayout,
        paginationMode: settings.paginationMode || defaultArchiveSettings.paginationMode,
        postsPerPage: boundedPostsPerPage(settings.postsPerPage),
        showFeaturedStrip: settings.showFeaturedStrip !== false,
        showSidebar: settings.showSidebar !== false,
        showSortFilters: settings.showSortFilters !== false,
        sidebarModules: settings.sidebarModules || defaultArchiveSettings.sidebarModules,
      }
    } catch {
      return defaultArchiveSettings
    }
  },
)

