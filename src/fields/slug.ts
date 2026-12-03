import type { Field } from 'payload'

import { contentLocale } from '../i18n/locale'
import { contentSlug } from '../lib/content-slug'

export const slugField = (sourceField = 'title'): Field => ({
  name: 'slug',
  type: 'text',
  required: true,
  unique: true,
  index: true,
  admin: {
    position: 'sidebar',
    description: contentLocale.language === 'km'
      ? 'Auto-translates Khmer titles into English URL slugs. Edit only if you need a custom URL.'
      : 'Leave blank to generate a web address from the title or name. Use letters, numbers and hyphens.',
    components: {
      Field: {
        path: '/components/admin/AITranslatedSlugField#AITranslatedSlugField',
        clientProps: { sourceField },
      },
    },
  },
  hooks: {
    beforeValidate: [
      ({ value, data, originalDoc }) => {
        if (typeof value === 'string' && value.length > 0) {
          return value === originalDoc?.slug ? value : contentSlug(value)
        }
        const source = data?.[sourceField]
        if (typeof source === 'string' && source.length > 0) {
          return contentSlug(source)
        }
        return value
      },
    ],
  },
})
