export type SchemaShape = {
  enums: Record<string, readonly string[]>
  tables: Record<string, readonly string[]>
}

/**
 * Lists what the code expects but the database lacks. Anything extra in the
 * database is ignored, because migrations add deliberate objects the Payload
 * config never mentions, such as the Khmer search indexes.
 */
export function findSchemaGaps(expected: SchemaShape, actual: SchemaShape): string[] {
  const gaps: string[] = []

  for (const [table, columns] of Object.entries(expected.tables)) {
    const existing = actual.tables[table]
    if (!existing) {
      gaps.push(`missing table       ${table}`)
      continue
    }
    for (const column of columns) {
      if (!existing.includes(column)) gaps.push(`missing column      ${table}.${column}`)
    }
  }

  for (const [name, values] of Object.entries(expected.enums)) {
    const existing = actual.enums[name]
    if (!existing) {
      gaps.push(`missing enum        ${name}`)
      continue
    }
    for (const value of values) {
      if (!existing.includes(value)) gaps.push(`missing enum value  ${name}.${value}`)
    }
  }

  return gaps.sort()
}
