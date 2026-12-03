import { adminI18n } from './i18n/admin'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { BlocksFeature, UploadFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { s3Storage } from '@payloadcms/storage-s3'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { seoPlugin } from '@payloadcms/plugin-seo'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { seoFieldsWithGeoGenerator } from './fields/postSearch'
import { BibleVerse } from './blocks/BibleVerse'
import { DropCap } from './blocks/DropCap'
import { VideoEmbed } from './blocks/VideoEmbed'
import { Categories } from './collections/Categories'
import { Comments } from './collections/Comments'
import { EvergreenCampaigns } from './collections/EvergreenCampaigns'
import { EvergreenLog } from './collections/EvergreenLog'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { PostCounterDays } from './collections/PostCounterDays'
import { PostCounters } from './collections/PostCounters'
import { PostDownloads } from './collections/PostDownloads'
import { Posts } from './collections/Posts'
import { Reactions } from './collections/Reactions'
import { Tags } from './collections/Tags'
import { Users } from './collections/Users'
import { commentEndpoints } from './endpoints/comments'
import { adminAIEndpoints } from './endpoints/adminAI'
import { bookEndpoints } from './endpoints/books'
import { counterEndpoints } from './endpoints/counters'
import { evergreenEndpoints } from './endpoints/evergreen'
import { searchEndpoints } from './endpoints/search'
import { ArchiveSettings } from './globals/ArchiveSettings'
import { FooterSettings } from './globals/FooterSettings'
import { HomepageSettings } from './globals/HomepageSettings'
import { MainNavigation } from './globals/MainNavigation'
import { PostSettings } from './globals/PostSettings'
import { SiteSettings } from './globals/SiteSettings'
import { editorsAndAdmins } from './access/roles'
import { isJobsRunAuthorized } from './lib/jobsRunAuth'
import { resolveSiteIdentity } from './lib/site-identity'
import { previewPath } from './lib/preview'
import { collectEngagementTask } from './lib/tasks/collectEngagement'
import { evergreenPublishTask } from './lib/tasks/evergreenPublish'
import { generateShareImageTask } from './lib/tasks/generateShareImage'
import { publishScheduledPostTask } from './lib/tasks/publishScheduledPost'
import { socialPublishTask } from './lib/tasks/socialPublish'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const serverURL = process.env.NEXT_PUBLIC_SERVER_URL
const isPayloadMigrationCommand = process.argv.some((arg) => arg.includes('migrate'))
const shouldPushSchema =
  process.env.NODE_ENV !== 'production' &&
  process.env.PAYLOAD_DISABLE_DB_PUSH !== 'true' &&
  !isPayloadMigrationCommand

export default buildConfig({
  telemetry: false,
  i18n: adminI18n,
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' — Gathered Type CMS',
      icons: [{ rel: 'icon', type: 'image/svg+xml', url: '/favicon.svg' }],
    },
    components: {
      // Show the site identity in navigation and on the sign-in screen.
      graphics: {
        Icon: '/components/admin/BrandIcon#BrandIcon',
        Logo: '/components/admin/BrandLogo#BrandLogo',
      },
      beforeNavLinks: ['/components/admin/EditorialNav#EditorialNav'],
      views: {
        // Replace Payload's default dashboard with a content-creator cockpit:
        // quick actions, stats, view/publishing graphs, drafts, schedule, evergreen.
        dashboard: {
          Component: '/components/admin/AdminDashboardView#AdminDashboardView',
        },
        scheduledPublishes: {
          Component: '/components/admin/ScheduledPublishesView#ScheduledPublishesView',
          path: '/scheduled',
        },
        evergreen: {
          Component: '/components/admin/EvergreenDashboardView#EvergreenDashboardView',
          path: '/evergreen',
        },
        moderation: {
          Component: '/components/admin/ModerationView#ModerationView',
          path: '/moderation',
        },
      },
    },
    livePreview: {
      collections: ['posts', 'pages'],
      url: ({ collectionConfig, data }) => {
        if (!collectionConfig) return null
        if (collectionConfig.slug !== 'posts' && collectionConfig.slug !== 'pages') return null

        return previewPath(data, collectionConfig.slug)
      },
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 390,
          height: 844,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 1000,
        },
      ],
    },
  },
  collections: [
    Users,
    Media,
    Posts,
    Pages,
    Categories,
    Tags,
    Comments,
    PostCounters,
    PostDownloads,
    PostCounterDays,
    Reactions,
    EvergreenCampaigns,
    EvergreenLog,
  ],
  endpoints: [
    ...adminAIEndpoints,
    ...counterEndpoints,
    ...commentEndpoints,
    ...searchEndpoints,
    ...bookEndpoints,
    ...evergreenEndpoints,
  ],
  jobs: {
    enableConcurrencyControl: true,
    tasks: [
      publishScheduledPostTask,
      generateShareImageTask,
      socialPublishTask,
      evergreenPublishTask,
      collectEngagementTask,
    ],
    // Gate /api/payload-jobs/run by a bearer token so the scheduled
    // task (and only it) can trigger the queue. Without a token configured
    // the endpoint is locked down — admin-user runs still work via cookie.
    // Same gate guards the evergreen tick endpoint (src/endpoints/evergreen.ts).
    access: {
      run: ({ req }) => isJobsRunAuthorized(req),
    },
  },
  globals: [
    SiteSettings,
    MainNavigation,
    FooterSettings,
    HomepageSettings,
    ArchiveSettings,
    PostSettings,
  ],
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      // Replace the default UploadFeature with one that adds a `caption`
      // field on the media collection — authors can fill this in via the
      // upload modal and the frontend renders it as a <figcaption>.
      ...defaultFeatures.filter((f) => f.key !== 'upload'),
      UploadFeature({
        collections: {
          media: {
            fields: [
              {
                name: 'caption',
                type: 'text',
                admin: { description: 'Optional text shown beneath the image.' },
              },
            ],
          },
        },
      }),
      BlocksFeature({
        blocks: [VideoEmbed, DropCap],
        // BibleVerse sits inside paragraphs (not on its own line). Authors
        // insert via the slash menu while typing prose; readers see a styled
        // chip linking to BibleGateway.
        inlineBlocks: [BibleVerse],
      }),
    ],
  }),
  secret: process.env.PAYLOAD_SECRET || '',
  serverURL,
  cors: serverURL ? [serverURL] : [],
  csrf: serverURL ? [serverURL] : [],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI || '',
    },
    // Dev: push schema changes automatically.
    // Prod: require an explicit migration. This stops accidental destructive
    // auto-syncs in prod and forces every schema change to land as a tracked
    // migration file.
    push: shouldPushSchema,
  }),
  // Stream large uploads to disk and stop oversized requests before they can
  // exhaust the application container. Individual image pixel limits live on
  // the Media collection's Sharp constructor options.
  upload: {
    abortOnLimit: true,
    limits: {
      fileSize: 64 * 1024 * 1024,
    },
    // Payload caps the whole multipart request at 50 MB by default. Keep this just
    // above fileSize so oversized files get the clearer message below.
    requestSizeLimit: 66 * 1024 * 1024,
    responseOnLimit: 'File exceeds the 64 MB upload limit.',
    tempFileDir: '/tmp',
    useTempFiles: true,
  },
  sharp,
  plugins: [
    s3Storage({
      enabled: process.env.MEDIA_STORAGE !== 'local',
      alwaysInsertFields: true,
      collections: {
        media: {
          disablePayloadAccessControl: true,
          prefix: 'media',
          // Serve media directly from the public R2 hostname (CDN) when set,
          // so URLs in the DB and frontend point at the configured media host instead
          // of being proxied through Payload's /api/media/file/ route.
          generateFileURL: ({ filename, prefix = '' }) => {
            const base = process.env.R2_PUBLIC_URL?.replace(/\/+$/, '')
            if (!base) return ''
            const key = prefix ? `${prefix}/${filename}` : filename
            return `${base}/${key}`
          },
        },
      },
      bucket: process.env.R2_BUCKET || '',
      config: {
        endpoint: process.env.R2_ENDPOINT,
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
        },
        region: 'auto',
        forcePathStyle: true,
      },
    }),
    seoPlugin({
      collections: ['pages'],
      uploadsCollection: 'media',
      fields: seoFieldsWithGeoGenerator,
      generateTitle: async ({ doc, req }) => {
        const brand = resolveSiteIdentity(await req.payload.findGlobal({ slug: 'siteSettings', depth: 0, req }))
        return doc?.title ? `${doc.title} — ${brand.name}` : brand.name
      },
    }),
    redirectsPlugin({
      collections: ['posts', 'pages'],
      overrides: {
        access: {
          read: () => true,
          create: editorsAndAdmins,
          update: editorsAndAdmins,
          delete: editorsAndAdmins,
        },
      },
    }),
  ],
})
