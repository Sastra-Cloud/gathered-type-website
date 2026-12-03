/**
 * Khmer-aware search over a small catalog held in memory (maps, books, resources).
 *
 * Khmer is written without spaces. Editors put invisible zero-width spaces between words, which a
 * visitor's query never contains, and subscript ដ (្ដ) and ត (្ត) look the same in most fonts and are
 * typed either way. So the catalog and the query are both reduced to a search key: NFC, no
 * invisible characters, ្ដ written as ្ត, lower case, single spaces.
 *
 * Results come in three groups, each ranked by where it matched (titles before descriptions):
 * 1. the whole query as a phrase;
 * 2. every space-separated word of the query, in any order;
 * 3. every word of the query after splitting run-together Khmer into words the catalog uses.
 *
 * Tier 3 splits with a vocabulary taken from the catalog itself (its invisible word breaks, plus the
 * runtime's Khmer word breaker where it has one) instead of relying on the browser or edge runtime,
 * whose Khmer word breaking varies.
 */

const INVISIBLE = /[​-‍⁠﻿­]/g
const WORD_BREAKS = /[\s​-‍⁠﻿­]+/
const COENG_DA = /្ដ/g
const KHMER = /[ក-៿᧠-᧿]/
const KHMER_RUN = /[ក-៿᧠-᧿]+/g
const MAX_QUERY = 120
const MAX_WORD = 24

/** The form both catalog text and queries are compared in. Same length rules as typed text. */
export function searchKey(value: string | null | undefined): string {
  if (!value) return ""
  return value
    .normalize("NFC")
    .replace(INVISIBLE, "")
    .replace(COENG_DA, "្ត")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim()
}

function segmenter() {
  const Segmenter = (Intl as { Segmenter?: typeof Intl.Segmenter }).Segmenter
  if (!Segmenter) return null
  try {
    return new Segmenter("km", { granularity: "word" })
  } catch {
    return null
  }
}

/** Every Khmer word the catalog's text uses: its own word breaks, and the runtime's where available. */
export function buildVocabulary(texts: Array<string | null | undefined>): Set<string> {
  const words = new Set<string>()
  const breaker = segmenter()
  for (const text of texts) {
    if (!text) continue
    for (const piece of text.normalize("NFC").split(WORD_BREAKS)) {
      for (const run of searchKey(piece).match(KHMER_RUN) ?? []) {
        if (run.length <= MAX_WORD) words.add(run)
        if (breaker) {
          for (const part of Array.from(breaker.segment(run))) {
            const word = part.segment.trim()
            if (word && KHMER.test(word) && word.length <= MAX_WORD) words.add(word)
          }
        }
      }
    }
  }
  return words
}

/**
 * Splits a run of Khmer into catalog words, covering every character and using as few words as
 * possible (so longer words win). Returns null when the run can't be covered.
 */
export function splitKhmer(run: string, vocabulary: Set<string>): string[] | null {
  const best: Array<string[] | null> = [[]]
  for (let end = 1; end <= run.length; end++) {
    best[end] = null
    for (let start = Math.max(0, end - MAX_WORD); start < end; start++) {
      const before = best[start]
      const word = run.slice(start, end)
      if (before && vocabulary.has(word) && (!best[end] || before.length + 1 < best[end]!.length)) {
        best[end] = [...before, word]
      }
    }
  }
  return best[run.length] ?? null
}

/** One weighted piece of an item's text, such as its titles (high) or its description (low). */
export interface SearchField {
  weight: number
  text: string | null | undefined
}

export interface SearchIndex<T> {
  items: Array<{ item: T; order: number; fields: Array<{ weight: number; key: string }> }>
  vocabulary: Set<string>
}

/** Prepares a catalog once, so each search only compares strings. */
export function buildIndex<T>(items: T[], fieldsOf: (item: T) => SearchField[]): SearchIndex<T> {
  const raw: string[] = []
  const entries = items.map((item, order) => {
    const fields = fieldsOf(item)
    for (const field of fields) if (field.text) raw.push(field.text)
    return { item, order, fields: fields.map((field) => ({ weight: field.weight, key: searchKey(field.text) })).filter((field) => field.key) }
  })
  return { items: entries, vocabulary: buildVocabulary(raw) }
}

function rank<T>(index: SearchIndex<T>, tokens: string[]): T[] {
  const scored: Array<{ item: T; order: number; score: number }> = []
  for (const entry of index.items) {
    let score = 0
    for (const token of tokens) {
      let best = 0
      for (const field of entry.fields) if (field.weight > best && field.key.includes(token)) best = field.weight
      if (!best) {
        score = 0
        break
      }
      score += best
    }
    if (score) scored.push({ item: entry.item, order: entry.order, score })
  }
  return scored.sort((a, b) => b.score - a.score || a.order - b.order).map((entry) => entry.item)
}

const unique = (tokens: string[]) => Array.from(new Set(tokens.filter(Boolean)))

/** Splits each Khmer run of a word into catalog words; other characters stay as they are. */
function khmerWords(word: string, vocabulary: Set<string>): string[] {
  const parts: string[] = []
  const runs = new RegExp(KHMER_RUN.source, "g")
  let last = 0
  let match: RegExpExecArray | null
  while ((match = runs.exec(word))) {
    if (match.index > last) parts.push(word.slice(last, match.index))
    parts.push(...(splitKhmer(match[0], vocabulary) ?? [match[0]]))
    last = match.index + match[0].length
  }
  if (last < word.length) parts.push(word.slice(last))
  return parts.map((part) => part.trim()).filter(Boolean)
}

/**
 * The matching items, best first: whole-phrase matches, then items with every word, then items with
 * every word of the query once run-together Khmer is split. An empty query returns every item.
 */
export function search<T>(index: SearchIndex<T>, rawQuery: string): T[] {
  const query = searchKey(rawQuery).slice(0, MAX_QUERY).trim()
  if (!query) return index.items.map((entry) => entry.item)

  const results = new Set<T>(rank(index, [query]))
  const words = unique(query.split(" "))
  if (words.length > 1) for (const item of rank(index, words)) results.add(item)
  const pieces = unique(words.flatMap((word) => khmerWords(word, index.vocabulary)))
  if (pieces.length > words.length) for (const item of rank(index, pieces)) results.add(item)
  return Array.from(results)
}
