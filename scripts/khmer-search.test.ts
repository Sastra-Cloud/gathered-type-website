import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buildIndex, search, searchKey, splitKhmer } from '../src/lib/search/khmer-search'
import { buildHighlightSnippet, searchKeyKhmer } from '../src/utilities/khmerSearch'

const ZWSP = '​'
const DA = '្ដ'
const TA = '្ត'

test('search keys drop invisible characters and write subscript da as subscript ta', () => {
  assert.equal(searchKey(`ព្រះ${ZWSP}គម្ពីរ‌­`), 'ព្រះគម្ពីរ')
  assert.equal(searchKey(`ក${DA}`), `ក${TA}`)
  assert.equal(searchKey('  Grace  OF God '), 'grace of god')
  assert.equal(searchKeyKhmer(`ក${DA}${ZWSP}`), `ក${TA}`)
})

test('splits run-together Khmer into the fewest catalog words', () => {
  const vocabulary = new Set(['មនុស្ស', 'បាប', 'មនុ'])
  assert.deepEqual(splitKhmer('មនុស្សបាប', vocabulary), ['មនុស្ស', 'បាប'])
  assert.equal(splitKhmer('មនុស្សល្អ', vocabulary), null)
})

const books = [
  { id: 'a', title: `មនុស្ស${ZWSP}ដែល${ZWSP}មាន${ZWSP}បាប`, body: 'The sinful man' },
  { id: 'b', title: 'The Attributes of God', body: `ការ${ZWSP}ស${DA}ាប់` },
  { id: 'c', title: 'Grace', body: 'the attributes of god in a phrase' },
]
const index = buildIndex(books, (book) => [
  { weight: 4, text: book.title },
  { weight: 1, text: book.body },
])
const ids = (query: string) => search(index, query).map((book) => book.id)

test('finds Khmer typed without the stored zero-width spaces, as a phrase or as words', () => {
  assert.deepEqual(ids('មនុស្សដែលមានបាប'), ['a'])
  assert.deepEqual(ids('មនុស្ស បាប'), ['a'])
  assert.deepEqual(ids('មនុស្សបាប'), ['a'])
})

test('treats the two subscripts alike', () => {
  assert.deepEqual(ids(`ការស${TA}ាប់`), ['b'])
})

test('lists phrase matches first, then items with every word', () => {
  assert.deepEqual(ids('attributes of god'), ['b', 'c'])
  assert.deepEqual(ids('the god'), ['b', 'c'])
  assert.deepEqual(ids('nothing here'), [])
  assert.deepEqual(ids(''), ['a', 'b', 'c'])
})

test('highlights a match typed with the other subscript, keeping the stored letters', () => {
  const parts = buildHighlightSnippet(`ការស${DA}ាប់ព្រះ`, [`ស${TA}ាប់`])
  assert.deepEqual(parts.filter((part) => part.match).map((part) => part.text), [`ស${DA}ាប់`])
})
