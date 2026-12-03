import assert from 'node:assert/strict'
import { test } from 'node:test'

import { findSchemaGaps, type SchemaShape } from './schema-gaps'

const expected: SchemaShape = {
  enums: { enum_posts_status: ['draft', 'published'] },
  tables: {
    media: ['id', 'filename', '_objectkey'],
    users: ['id', 'email', 'reset_password_requested_at'],
  },
}

test('passes when the database has everything the code expects', () => {
  assert.deepEqual(findSchemaGaps(expected, expected), [])
})

test('names the columns behind the Payload 3.92 outage', () => {
  const actual: SchemaShape = {
    enums: expected.enums,
    tables: { media: ['id', 'filename'], users: ['id', 'email'] },
  }

  assert.deepEqual(findSchemaGaps(expected, actual), [
    'missing column      media._objectkey',
    'missing column      users.reset_password_requested_at',
  ])
})

test('reports a missing table once instead of each of its columns', () => {
  const actual: SchemaShape = { enums: expected.enums, tables: { users: expected.tables.users } }

  assert.deepEqual(findSchemaGaps(expected, actual), ['missing table       media'])
})

test('reports missing enums and enum values', () => {
  assert.deepEqual(findSchemaGaps(expected, { enums: {}, tables: expected.tables }), [
    'missing enum        enum_posts_status',
  ])
  assert.deepEqual(
    findSchemaGaps(expected, {
      enums: { enum_posts_status: ['draft'] },
      tables: expected.tables,
    }),
    ['missing enum value  enum_posts_status.published'],
  )
})

test('ignores database objects the code does not mention', () => {
  const actual: SchemaShape = {
    enums: { ...expected.enums, enum_retired: ['old'] },
    tables: {
      media: [...expected.tables.media, 'legacy_column'],
      retired_table: ['id'],
      users: expected.tables.users,
    },
  }

  assert.deepEqual(findSchemaGaps(expected, actual), [])
})
