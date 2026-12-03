'use client'

import { createClientFeature } from '@payloadcms/richtext-lexical/client'
import { useLexicalComposerContext } from '@payloadcms/richtext-lexical/lexical/react/LexicalComposerContext'
import { useEffect, useId } from 'react'

const formatCommands: Record<string, string> = {
  bold: 'Bold',
  italic: 'Italic',
  underline: 'Underline',
  strikethrough: 'Strikethrough',
  subscript: 'Subscript',
  superscript: 'Superscript',
  inlineCode: 'Inline code',
}

const actionCommands: Record<string, string> = {
  link: 'Link',
  indentDecrease: 'Decrease indent',
  indentIncrease: 'Increase indent',
}

function ArticleEditorLabels() {
  const [editor] = useLexicalComposerContext()
  const labelId = useId()

  useEffect(() => {
    let observer: MutationObserver | undefined
    const unregister = editor.registerRootListener((root) => {
      observer?.disconnect()
      const field = root?.closest('.rich-text-lexical')
      if (!root || !field?.classList.contains('post-body-field')) return

      const label = field.querySelector<HTMLLabelElement>('.field-label')
      if (label) {
        label.id ||= labelId
        root.setAttribute('aria-labelledby', label.id)
      }
      root.setAttribute('aria-multiline', 'true')
      root.setAttribute('aria-required', 'true')

      const toolbar = field.querySelector('.fixed-toolbar')
      if (!toolbar) return
      const labelCommands = () => {
        for (const button of toolbar.querySelectorAll<HTMLButtonElement>(
          'button[data-button-key]',
        )) {
          const key = button.dataset.buttonKey ?? ''
          const name = formatCommands[key] ?? actionCommands[key]
          if (!name) continue
          if (!button.hasAttribute('aria-label')) {
            button.setAttribute('aria-label', name)
            button.title ||= name
          }
          if (formatCommands[key]) {
            button.setAttribute('aria-pressed', String(button.classList.contains('active')))
          }
          button.setAttribute('aria-disabled', String(button.classList.contains('disabled')))
        }
      }
      labelCommands()
      observer = new MutationObserver(labelCommands)
      observer.observe(toolbar, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class'],
      })
    })
    return () => {
      observer?.disconnect()
      unregister()
    }
  }, [editor, labelId])
  return null
}

export const ArticleEditorLabelsFeature = createClientFeature({
  plugins: [{ Component: ArticleEditorLabels, position: 'normal' }],
})
