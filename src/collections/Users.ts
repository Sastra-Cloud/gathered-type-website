import type { CollectionConfig } from 'payload'

import { adminFieldAccess, admins, editorsAndAdmins, hasRole } from '../access/roles'
import { contentLocale } from '../i18n/locale'
import { contentSlug } from '../lib/content-slug'
import { revalidateAuthorPaths } from '../lib/revalidate'


function authorSlug(value: string) {
  return contentSlug(contentLocale.language === 'km' ? value.normalize('NFKD') : value)
}

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role', 'slug'],
    description: 'Admin users and public authors used by author archive pages.',
  },
  defaultSort: 'name',
  access: {
    // Editors can select public author profiles on posts, but only admins can
    // create, modify, or remove authentication records.
    read: editorsAndAdmins,
    create: admins,
    update: admins,
    delete: admins,
    admin: ({ req: { user } }) => hasRole(user, ['admin', 'editor']),
  },
  hooks: {
    afterChange: [
      ({ context, doc }) => {
        if (context.skipRevalidate || context.fromMigration) return
        revalidateAuthorPaths(doc)
      },
    ],
    afterDelete: [
      ({ context, doc }) => {
        if (context.skipRevalidate || context.fromMigration) return
        revalidateAuthorPaths(doc)
      },
    ],
  },
  defaultPopulate: {
    name: true,
    slug: true,
  },
  fields: [
    { name: 'name', type: 'text' },
    {
      name: 'slug',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Public author URL slug. Auto-generated from name or email when blank.',
      },
      hooks: {
        beforeValidate: [
          ({ data, originalDoc, value }) => {
            if (typeof value === 'string' && value.length > 0) {
              return value === originalDoc?.slug ? value : authorSlug(value)
            }

            const source =
              typeof data?.name === 'string' && data.name
                ? data.name
                : typeof data?.email === 'string'
                  ? data.email.split('@')[0]
                  : ''

            return source ? authorSlug(source) : value
          },
        ],
      },
    },
    {
      name: 'bio',
      type: 'textarea',
      maxLength: 1000,
      admin: { description: 'Optional public author archive description.' },
    },
    { name: 'website', type: 'text' },
    {
      name: 'role',
      type: 'select',
      defaultValue: 'editor',
      required: true,
      access: {
        create: adminFieldAccess,
        update: adminFieldAccess,
      },
      options: [
        { label: 'Admin', value: 'admin' },
        { label: 'Editor', value: 'editor' },
        { label: 'Author', value: 'author' },
      ],
    },
  ],
}
