/**
 * Fails when the code expects a table, column, or enum value the database does
 * not have. A Payload upgrade can add columns to its generated queries with no
 * config change here, and every query that reads them then returns 500.
 *
 * Runs after `pnpm migrate` in CI and in the Docker build, so a failure stops
 * the deploy while the current container keeps serving. Read-only: it never
 * pushes or migrates.
 *
 *   pnpm migrate && pnpm check:schema
 */
import { sql, type PostgresAdapter } from '@payloadcms/db-postgres'
import { getTableConfig, type PgTable } from '@payloadcms/db-postgres/drizzle/pg-core'
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { findSchemaGaps, type SchemaShape } from './schema-gaps'

// Outside production getPayload pushes the schema unless this is set. That would
// change the database and hide the very gap this script exists to find.
if (process.env.PAYLOAD_DISABLE_DB_PUSH !== 'true') {
  console.error('Refusing to run with schema push enabled. Use `pnpm check:schema`.')
  process.exit(1)
}

const payload = await getPayload({ config })
const db = payload.db as unknown as PostgresAdapter

const expected: SchemaShape = {
  enums: Object.fromEntries(
    Object.values(db.enums).map((item) => [item.enumName, item.enumValues]),
  ),
  tables: Object.fromEntries(
    Object.values(db.tables).map((table) => {
      const { columns, name } = getTableConfig(table as PgTable)
      return [name, columns.map((column) => column.name)]
    }),
  ),
}

// Guards against an adapter upgrade emptying the lists and passing vacuously.
if (Object.keys(expected.tables).length === 0) {
  console.error('Schema check failed: Payload reported no tables to check.')
  process.exit(1)
}

const columnRows = await db.drizzle.execute(sql`
  SELECT table_name AS owner, column_name AS item
  FROM information_schema.columns
  WHERE table_schema = current_schema()
`)
const enumRows = await db.drizzle.execute(sql`
  SELECT t.typname AS owner, e.enumlabel AS item
  FROM pg_enum e
  JOIN pg_type t ON t.oid = e.enumtypid
  WHERE t.typnamespace = current_schema()::regnamespace
`)

function groupRows(rows: readonly Record<string, unknown>[]): Record<string, string[]> {
  const grouped: Record<string, string[]> = {}
  for (const row of rows) {
    const owner = String(row.owner)
    ;(grouped[owner] ??= []).push(String(row.item))
  }
  return grouped
}

const gaps = findSchemaGaps(expected, {
  enums: groupRows(enumRows.rows),
  tables: groupRows(columnRows.rows),
})

if (gaps.length > 0) {
  console.error(
    [
      'Schema check failed. The code expects database objects that no migration created,',
      'so queries that touch them would return 500:',
      '',
      ...gaps.map((gap) => `  ${gap}`),
      '',
      'Create a migration for them, then check again:',
      '  pnpm migrate:create <name>',
      '  pnpm migrate && pnpm check:schema',
    ].join('\n'),
  )
  process.exit(1)
}

const columnCount = Object.values(expected.tables).reduce((sum, list) => sum + list.length, 0)
console.log(
  `Schema check passed: ${Object.keys(expected.tables).length} tables, ${columnCount} columns, ` +
    `${Object.keys(expected.enums).length} enums.`,
)
process.exit(0)
