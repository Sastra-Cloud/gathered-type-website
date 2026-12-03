import { contentLocale } from '../i18n/locale'
import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import type { Field } from 'payload'

export function seoFieldsWithGeoGenerator({ defaultFields }: { defaultFields: Field[] }): Field[] {
  if (contentLocale.language !== 'km') return defaultFields

  return defaultFields.flatMap((field): Field[] => {
    if (!('name' in field) || field.name !== 'description') return [field]

    return [
      {
        name: 'description',
        type: 'textarea',
        admin: { hidden: true },
        localized: 'localized' in field ? field.localized : undefined,
      },
      {
        name: 'seoGeoGenerator',
        type: 'ui',
        admin: { components: { Field: '/components/admin/SeoGeoGenerator#SeoGeoGenerator' } },
      },
    ]
  })
}

export const postSearchField: Field = {
  name: 'meta',
  type: 'group',
  label: 'Search preview',
  fields: seoFieldsWithGeoGenerator({
    defaultFields: [
      OverviewField({}),
      MetaTitleField({ hasGenerateFn: true }),
      MetaDescriptionField({ hasGenerateFn: false }),
      MetaImageField({ hasGenerateFn: false, relationTo: 'media' }),
      PreviewField({ hasGenerateFn: false }),
    ],
  }),
}
