'use client'

import { useDocumentInfo, useDocumentTitle, useFormFields } from '@payloadcms/ui'
import { ArrowLeft, ArrowRight, Check, CircleHelp, Eye, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { excerptFromContent } from '@/lib/excerpt'
import { newPostEditorHashes } from '@/lib/new-post-editor'
import { postEditorSections, postEditorTabsClass } from '@/lib/post-editor-sections'

const guidePreference = 'gathered-type:post-editor-guide'
const guideHistoryKey = 'gathered-type:post-editor-entry'
const tabButton = 'tabs-field__tab-button'

function editorTabs(from: HTMLElement | null) {
  return from
    ?.closest('form')
    ?.querySelector(`.${postEditorTabsClass} > .tabs-field__tabs-wrap > .tabs-field__tabs`)
}

function openSection(from: HTMLElement, index: number, fieldSelector?: string) {
  const form = from.closest('form')
  const button = editorTabs(from)?.querySelectorAll<HTMLButtonElement>(`.${tabButton}`)[index]
  button?.click()
  if (fieldSelector) {
    requestAnimationFrame(() => {
      const field = form?.querySelector<HTMLElement>(fieldSelector) ?? button
      field?.focus()
    })
  }
}

function editAddress(from: HTMLElement) {
  const input = from.closest('form')?.querySelector<HTMLInputElement>('.ai-slug-field__input')
  const editButton = input
    ?.closest('.ai-slug-field')
    ?.querySelector<HTMLButtonElement>('.ai-slug-field__actions button')
  if (input?.readOnly && editButton && !editButton.disabled) {
    editButton.click()
    return
  }
  input?.focus()
}

export function PostEditorGuide() {
  const { id, hasSavePermission, isTrashed } = useDocumentInfo()
  const { title: headingTitle, setDocumentTitle } = useDocumentTitle()
  const blankTitle = useFormFields(([fields]) => !fields.title?.value)
  useEffect(() => {
    if (!blankTitle || !id || String(headingTitle) !== String(id)) return
    const frame = requestAnimationFrame(() => setDocumentTitle('Untitled post'))
    return () => cancelAnimationFrame(frame)
  }, [blankTitle, headingTitle, id, setDocumentTitle])
  const root = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const openButton = useRef<HTMLButtonElement>(null)
  const [guided, setGuided] = useState(false)
  const [step, setStep] = useState(0)
  const [panel, setPanel] = useState<HTMLElement | null>(null)
  const canGuide = hasSavePermission && !isTrashed

  useEffect(() => {
    if (!canGuide) return

    const { hash, pathname, search } = window.location
    if (id && (hash === newPostEditorHashes.guided || hash === newPostEditorHashes.regular)) {
      const guidedEntry = hash === newPostEditorHashes.guided
      // Consume the entry intent and keep the selected mode scoped to this history entry.
      window.history.replaceState(
        { ...window.history.state, [guideHistoryKey]: { id, guided: guidedEntry } },
        '',
        pathname + search,
      )
      if (guidedEntry && root.current) openSection(root.current, 0)
      setGuided(guidedEntry)
      return
    }

    const entry = window.history.state?.[guideHistoryKey]
    if (id && entry?.id === id) {
      setGuided(entry.guided)
      return
    }

    try {
      setGuided(sessionStorage.getItem(guidePreference) === 'open')
    } catch {
      setGuided(false)
    }
  }, [canGuide, id])

  useEffect(() => {
    if (!guided || !canGuide) return
    const tabs = editorTabs(root.current)
    if (!tabs) return

    setPanel(
      tabs
        .closest(`.${postEditorTabsClass}`)
        ?.querySelector<HTMLElement>(':scope > .tabs-field__content-wrap') ?? null,
    )
    // Payload owns tab selection and validation, including clicks outside the guide.
    const update = () => {
      const active = Array.from(tabs.children).findIndex((button) =>
        button.classList.contains(`${tabButton}--active`),
      )
      if (active >= 0 && active < postEditorSections.length) setStep(active)
    }
    const observer = new MutationObserver(update)
    observer.observe(tabs, { attributes: true, attributeFilter: ['class'], subtree: true })
    update()
    return () => observer.disconnect()
  }, [guided, canGuide])

  function changeMode(open: boolean) {
    const state = window.history.state
    if (id && state?.[guideHistoryKey]?.id === id) {
      window.history.replaceState({ ...state, [guideHistoryKey]: { id, guided: open } }, '')
    }
    try {
      sessionStorage.setItem(guidePreference, open ? 'open' : 'closed')
    } catch {
      // Keep the current choice in memory when storage is blocked.
    }
    setGuided(open)
    requestAnimationFrame(() => (open ? heading.current : openButton.current)?.focus())
  }

  function goTo(index: number) {
    if (root.current) openSection(root.current, index)
    requestAnimationFrame(() => heading.current?.focus())
  }

  if (!canGuide) return null

  const current = postEditorSections[step]
  const next = postEditorSections[step + 1]
  const optionalStep = step > 0 && Boolean(next)

  return (
    <section ref={root} className="post-editor-guide" aria-label="Post guide">
      {guided ? (
        <div className="post-editor-guide__card">
          <div className="post-editor-guide__top">
            <p>
              Step {step + 1} of {postEditorSections.length}
            </p>
            <button
              className="post-editor-guide__quiet"
              type="button"
              onClick={() => changeMode(false)}
            >
              <X aria-hidden="true" size={15} /> Close guide
            </button>
          </div>
          <h2 ref={heading} tabIndex={-1}>
            {current.label}
          </h2>
          <p className="post-editor-guide__help">{current.help}</p>
          {optionalStep && (
            <button className="post-editor-guide__skip" type="button" onClick={() => goTo(step + 1)}>
              Skip this step <ArrowRight aria-hidden="true" size={14} />
            </button>
          )}
        </div>
      ) : (
        <button
          ref={openButton}
          className="post-editor-guide__button"
          type="button"
          onClick={() => changeMode(true)}
        >
          <CircleHelp aria-hidden="true" size={17} /> Start post guide
        </button>
      )}
      {guided &&
        panel &&
        createPortal(
          <nav className="post-editor-guide__actions" aria-label="Post guide steps">
            {step > 0 && (
              <button
                className="post-editor-guide__button"
                type="button"
                onClick={() => goTo(step - 1)}
              >
                <ArrowLeft aria-hidden="true" size={16} /> Back
              </button>
            )}
            {next && (
              <button
                className="post-editor-guide__button post-editor-guide__button--primary"
                type="button"
                onClick={() => goTo(step + 1)}
              >
                Continue to {next.label.toLowerCase()}
                <ArrowRight aria-hidden="true" size={16} />
              </button>
            )}
          </nav>,
          panel,
        )}
    </section>
  )
}

type ArticleNode = { type?: string; children?: ArticleNode[]; value?: unknown }

function containsMedia(node: ArticleNode | undefined): boolean {
  if (!node) return false
  if (
    node.type === 'block' ||
    node.type === 'inlineBlock' ||
    (node.type === 'upload' && node.value)
  )
    return true
  return node.children?.some(containsMedia) ?? false
}

const reviewControls = [
  { id: 'preview-button', label: 'Preview' },
  { id: 'action-save-draft', label: 'Save draft' },
  { id: 'action-save', label: 'Publish' },
] as const

function readReviewControls(form: HTMLFormElement) {
  return reviewControls.flatMap(({ id, label }) => {
    const control = form.querySelector<HTMLElement>(`#${id}`)
    if (!control) return []
    return [
      {
        id,
        label: id === 'action-save' ? control.textContent?.trim() || label : label,
        disabled: control.matches(':disabled, [aria-disabled="true"]'),
      },
    ]
  })
}

export function PostPublishReview() {
  const root = useRef<HTMLElement>(null)
  const { hasSavePermission, isTrashed } = useDocumentInfo()
  const [actions, setActions] = useState<ReturnType<typeof readReviewControls>>([])
  const title = useFormFields(([fields]) => (fields.title?.value as string | undefined)?.trim())
  const article = useFormFields(([fields]) => {
    const value = fields.content?.value as { root?: ArticleNode } | undefined
    return Boolean(excerptFromContent(value) || containsMedia(value?.root))
  })
  const slug = useFormFields(([fields]) => (fields.slug?.value as string | undefined)?.trim())
  const validAddress = useFormFields(([fields]) => fields.slug?.valid !== false)
  const address = Boolean(slug && validAddress)
  const cover = useFormFields(([fields]) => Boolean(fields.featuredImage?.value))
  const category = useFormFields(([fields]) =>
    Boolean((fields.categories?.value as unknown[] | undefined)?.length),
  )
  const canEdit = hasSavePermission && !isTrashed

  useEffect(() => {
    const form = root.current?.closest('form')
    const controls = form?.querySelector('.doc-controls')
    if (!form || !controls || !canEdit) return

    // Mirror the existing controls as Payload changes their labels and availability.
    const update = () => {
      const next = readReviewControls(form)
      setActions((current) => {
        const unchanged =
          current.length === next.length &&
          current.every(
            (action, index) =>
              action.id === next[index].id &&
              action.label === next[index].label &&
              action.disabled === next[index].disabled,
          )
        return unchanged ? current : next
      })
    }

    const observer = new MutationObserver(update)
    observer.observe(controls, {
      attributes: true,
      attributeFilter: ['aria-disabled', 'disabled'],
      childList: true,
      characterData: true,
      subtree: true,
    })
    update()
    return () => observer.disconnect()
  }, [canEdit])

  const checks = [
    { name: 'Title', value: title, complete: Boolean(title), section: 0, field: '#field-title' },
    {
      name: 'Article',
      complete: article,
      section: 0,
      field: '.post-body-field [contenteditable="true"]',
    },
    { name: 'Web address', value: address ? slug : undefined, complete: address },
    {
      name: 'Cover image',
      complete: cover,
      section: 1,
      field: '#field-featuredImage button',
      optional: true,
    },
    {
      name: 'Category',
      complete: category,
      section: 2,
      field: '#field-categories input',
      optional: true,
    },
  ]
  const needsAttention = checks.some(({ complete, optional }) => !complete && !optional)

  return (
    <section ref={root} className="post-editor-review" aria-label="Before you publish">
      <h2>Before you publish</h2>
      <ul>
        {checks.map(({ name, value, complete, optional, section, field }) => (
          <li key={name}>
            <div className="post-editor-review__item">
              <span>{name}</span>
              {value && <span className="post-editor-review__value">{value}</span>}
            </div>
            <div className="post-editor-review__status">
              {complete ? (
                <span className="post-editor-review__set">
                  <Check aria-hidden="true" size={16} /> Added
                </span>
              ) : (
                <span className={optional ? undefined : 'post-editor-review__required'}>
                  {optional ? 'Optional' : 'Required'}
                </span>
              )}
              {canEdit && !complete && (
                <button
                  className="post-editor-review__edit"
                  type="button"
                  onClick={(event) => {
                    if (section === undefined) editAddress(event.currentTarget)
                    else openSection(event.currentTarget, section, field)
                  }}
                >
                  {section === undefined ? 'Check web address' : `Add ${name.toLowerCase()}`}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {canEdit && actions.length > 0 && (
        <div className="post-editor-review__footer">
          {needsAttention && <p>Complete the required items before publishing.</p>}
          <div className="post-editor-review__actions">
            {actions.map(({ id, label, disabled }) => (
              <button
                key={id}
                className={id === 'action-save' ? 'post-editor-review__publish' : undefined}
                disabled={disabled}
                type="button"
                onClick={(event) => {
                  event.currentTarget.closest('form')?.querySelector<HTMLElement>(`#${id}`)?.click()
                }}
              >
                {id === 'preview-button' && <Eye aria-hidden="true" size={16} />}
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
