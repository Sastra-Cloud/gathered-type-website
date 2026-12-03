type Node = { type?: string; text?: string; children?: Node[] }
type Document = { root: { children: Node[]; [key: string]: unknown }; [key: string]: unknown }

function textContent(value: unknown): string {
  if (!value || typeof value !== 'object') return ''
  const node = value as Node
  return (typeof node.text === 'string' ? node.text : '') +
    (Array.isArray(node.children) ? node.children.map(textContent).join('') : '')
}

// Split only at a top-level paragraph boundary. Links, lists, quotations and
// media stay intact, in order, and the persisted Lexical document is untouched.
export function splitForNewsletter(data: unknown): { before: Document; after: Document } | null {
  if (!data || typeof data !== 'object' || !('root' in data)) return null
  const document = data as Document
  const children = document.root?.children
  if (!Array.isArray(children) || children.some(node => !node || typeof node !== 'object')) return null
  if (children.map(textContent).join('').length < 700) return null
  let paragraphs = 0
  const index = children.findIndex(node => {
    if (node.type === 'paragraph' && textContent(node).trim()) paragraphs++
    return paragraphs === 3 && node.type === 'paragraph'
  })
  if (index < 0 || !children.slice(index + 1).some(node => textContent(node).trim().length > 30))
    return null
  return {
    before: { ...document, root: { ...document.root, children: children.slice(0, index + 1) } },
    after: { ...document, root: { ...document.root, children: children.slice(index + 1) } },
  }
}
