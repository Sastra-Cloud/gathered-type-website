import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitForNewsletter } from '../src/lib/newsletter-placement'

const paragraph = (text = 'អត្ថបទថ្មីៗពីផ្លូវពិត។ '.repeat(15)) => ({ type: 'paragraph', children: [{ type: 'text', text }] })
const document = (children: unknown[]) => ({ root: { type: 'root', version: 1, direction: null, children } })

test('inserts once after the third paragraph without changing content, metadata or nested elements', () => {
  const children = [
    paragraph(),
    { type: 'quote', children: [paragraph('quotation')] },
    paragraph(),
    { type: 'list', children: [{ type: 'listitem', children: [{ type: 'text', text: 'list text' }] }] },
    { type: 'upload', value: { id: 42, url: '/test-image.jpg' }, relationTo: 'media' },
    paragraph(),
    { type: 'heading', tag: 'h2', children: [{ type: 'text', text: 'next heading' }] },
    { type: 'paragraph', children: [{ type: 'link', fields: { url: 'https://example.test' }, children: [{ type: 'text', text: 'link text' }] }] },
    paragraph(),
  ]
  const original = document(children)
  const snapshot = structuredClone(original)
  const split = splitForNewsletter(original)!
  assert.ok(split)
  assert.equal(split.before.root.children.length, 6)
  assert.deepEqual([...split.before.root.children, ...split.after.root.children], children)
  assert.deepEqual(original, snapshot)
  assert.equal(split.before.root.children[4], children[4])
  assert.equal(split.after.root.version, 1)
  assert.equal(split.after.root.direction, null)
  assert.notEqual(split.before.root, original.root)
})

test('skips short documents, missing boundaries, malformed roots and articles with no meaningful continuation', () => {
  for (const input of [null, {}, { root: null }, document([null]), document([paragraph('short'), paragraph('short'), paragraph('short'), paragraph('short')]), document([paragraph(), paragraph()]), document([paragraph(), paragraph(), paragraph()]), document([paragraph(), paragraph(), paragraph(), { type: 'upload', value: 42 }]), document([paragraph(), paragraph(), paragraph(), paragraph('short')])])
    assert.equal(splitForNewsletter(input), null)
})
