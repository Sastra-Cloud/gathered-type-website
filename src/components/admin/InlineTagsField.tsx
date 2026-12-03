'use client'

import { contentSlug } from '@/lib/content-slug'

import { useField } from '@payloadcms/ui'
import React, { useEffect, useMemo, useRef, useState } from 'react'

type TagID = number | string

type TagOption = {
  id: TagID
  name?: string
  slug?: string
}

type RelationshipItem = TagID | { id?: TagID; value?: TagID; name?: string; slug?: string }

type TagsResponse = {
  docs?: TagOption[]
}

type CreateTagResponse = {
  doc?: TagOption
}

type RelationshipValue = RelationshipItem[] | null | undefined

const SEARCH_LIMIT = 8

function idFromValue(value: RelationshipItem): TagID | null {
  if (typeof value === 'number' || typeof value === 'string') return value
  if (value && typeof value === 'object') return value.id ?? value.value ?? null
  return null
}

function optionFromValue(value: RelationshipItem): TagOption | null {
  if (!value || typeof value !== 'object') return null
  const id = value.id ?? value.value
  if (id == null) return null
  return {
    id,
    name: value.name,
    slug: value.slug,
  }
}

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, ' ')
}

function sameName(a: string | undefined, b: string) {
  return normalizeName(a ?? '').toLowerCase() === normalizeName(b).toLowerCase()
}

function labelFor(tag: TagOption) {
  return tag.name || tag.slug || String(tag.id)
}

async function fetchTags(params: URLSearchParams) {
  const res = await fetch(`/api/tags?${params.toString()}`, { credentials: 'same-origin' })
  if (!res.ok) throw new Error(`Tags request failed (${res.status})`)
  const data = (await res.json()) as TagsResponse
  return Array.isArray(data.docs) ? data.docs : []
}

async function searchTags(query: string) {
  const params = new URLSearchParams()
  params.set('depth', '0')
  params.set('limit', String(SEARCH_LIMIT))
  params.set('sort', 'name')
  params.set('where[name][like]', query)
  return fetchTags(params)
}

async function fetchTagsByIds(ids: TagID[]) {
  if (ids.length === 0) return []

  const params = new URLSearchParams()
  params.set('depth', '0')
  params.set('limit', String(ids.length))
  params.set('where[id][in]', ids.map(String).join(','))
  return fetchTags(params)
}

async function fetchTagBySlug(slug: string) {
  if (!slug) return null

  const params = new URLSearchParams()
  params.set('depth', '0')
  params.set('limit', '1')
  params.set('where[slug][equals]', slug)
  const [tag] = await fetchTags(params)
  return tag ?? null
}

async function createTag(name: string, slug: string) {
  const res = await fetch('/api/tags', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, slug }),
  })

  if (!res.ok) throw new Error(`Create tag failed (${res.status})`)

  const data = (await res.json()) as CreateTagResponse
  if (!data.doc?.id) throw new Error('Create tag returned no document')

  return data.doc
}

export function InlineTagsField() {
  const { value, setValue } = useField<RelationshipValue>({ path: 'tags' })
  const inputRef = useRef<HTMLInputElement | null>(null)
  const slugInputRef = useRef<HTMLInputElement>(null)
  const [customSlug, setCustomSlug] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<TagOption[]>([])
  const [search, setSearch] = useState<{ query: string; options: TagOption[] | null } | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [focused, setFocused] = useState(false)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  const selectedIds = useMemo(() => {
    if (!Array.isArray(value)) return []
    return value.map(idFromValue).filter((id): id is TagID => id != null)
  }, [value])

  const selectedKey = selectedIds.map(String).join('|')

  useEffect(() => {
    if (!Array.isArray(value)) {
      setSelected([])
      return
    }

    const fromValue = value
      .map(optionFromValue)
      .filter((tag): tag is TagOption => tag != null && tag.name != null)

    if (fromValue.length) {
      setSelected((current) => {
        const byId = new Map(current.map((tag) => [String(tag.id), tag]))
        fromValue.forEach((tag) => byId.set(String(tag.id), tag))
        return selectedIds.map((id) => byId.get(String(id)) ?? { id })
      })
    } else {
      setSelected((current) =>
        selectedIds.map((id) => current.find((tag) => String(tag.id) === String(id)) ?? { id }),
      )
    }
  }, [selectedKey, value, selectedIds])

  useEffect(() => {
    let cancelled = false

    if (selectedIds.length === 0) return

    fetchTagsByIds(selectedIds)
      .then((tags) => {
        if (cancelled) return
        const byId = new Map(tags.map((tag) => [String(tag.id), tag]))
        setSelected(selectedIds.map((id) => byId.get(String(id)) ?? { id }))
      })
      .catch(() => {
        if (!cancelled) setError('Could not load selected tags.')
      })

    return () => {
      cancelled = true
    }
  }, [selectedKey, selectedIds])

  const normalizedQuery = normalizeName(query)

  useEffect(() => {
    if (!normalizedQuery) return

    let cancelled = false

    const timeout = setTimeout(() => {
      searchTags(normalizedQuery)
        .then((tags) => {
          if (cancelled) return
          setSearch({ query: normalizedQuery, options: tags })
        })
        .catch(() => {
          if (cancelled) return
          setSearch({ query: normalizedQuery, options: null })
        })
    }, 180)

    return () => {
      cancelled = true
      clearTimeout(timeout)
    }
  }, [normalizedQuery])

  const selectedIdSet = useMemo(() => new Set(selectedIds.map(String)), [selectedKey, selectedIds])
  const currentSearch = search?.query === normalizedQuery ? search : null
  const options = currentSearch?.options ?? []
  const loading = Boolean(normalizedQuery && !currentSearch)
  const searchFailed = currentSearch?.options === null
  const availableOptions = options.filter((tag) => !selectedIdSet.has(String(tag.id)))
  const exactExisting =
    normalizedQuery && [...selected, ...options].some((tag) => sameName(tag.name, normalizedQuery))
  const canCreate = Boolean(
    normalizedQuery && !loading && !creating && !searchFailed && !exactExisting,
  )
  const showMenu = focused && Boolean(normalizedQuery) && customSlug === null && !creating
  const optionCount = availableOptions.length + Number(canCreate)
  const activeOption =
    showMenu && activeIndex < optionCount ? `inline-tags-option-${activeIndex}` : undefined

  const applySelection = (tag: TagOption) => {
    if (!selectedIdSet.has(String(tag.id))) {
      setValue([...selectedIds, tag.id])
      setSelected((current) => [...current, tag])
    }
    setCustomSlug(null)
    setQuery('')
    setSearch(null)
    setActiveIndex(0)
    setError('')
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }

  const removeTag = (id: TagID) => {
    const next = selectedIds.filter((selectedId) => String(selectedId) !== String(id))
    setValue(next)
    setSelected((current) => current.filter((tag) => String(tag.id) !== String(id)))
    setError('')
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }

  const askForSlug = (value: string) => {
    setCustomSlug(value)
    window.requestAnimationFrame(() => {
      slugInputRef.current?.focus()
      slugInputRef.current?.select()
    })
  }

  const createAndSelect = async () => {
    if (!canCreate) return
    const name = normalizedQuery
    const slug = contentSlug(customSlug ?? name)
    if (!slug) {
      askForSlug('')
      return
    }

    setCreating(true)
    setError('')

    try {
      const tag = await createTag(name, slug)
      applySelection(tag)
    } catch {
      const existing = await fetchTagBySlug(slug).catch(() => null)
      if (existing && sameName(existing.name, name)) {
        applySelection(existing)
      } else if (existing) {
        askForSlug(customSlug ?? slug)
        setError('That tag web address is already in use. Enter a different address.')
      } else {
        setError('Could not create tag.')
      }
    } finally {
      setCreating(false)
    }
  }

  const chooseActive = () => {
    if (!showMenu || loading) return
    const active = availableOptions[activeIndex]
    if (active) {
      applySelection(active)
      return
    }
    if (canCreate && activeIndex === availableOptions.length) void createAndSelect()
  }

  return (
    <div className="inline-tags-field">
      <label className="admin-field-heading" htmlFor="inline-tags-input">
        Tags
      </label>

      <div className="inline-tags-field__box">
        {selected.map((tag) => (
          <span className="inline-tags-field__chip" key={String(tag.id)}>
            <bdi className="inline-tags-field__chip-label">{labelFor(tag)}</bdi>
            <button
              type="button"
              disabled={creating}
              aria-label={`Remove ${labelFor(tag)}`}
              onClick={() => removeTag(tag.id)}
            >
              ×
            </button>
          </span>
        ))}

        <input
          ref={inputRef}
          id="inline-tags-input"
          value={query}
          placeholder="Search or create tags"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showMenu}
          aria-controls={showMenu ? 'inline-tags-options' : undefined}
          aria-activedescendant={activeOption}
          readOnly={creating}
          onBlur={() => setFocused(false)}
          onChange={(event) => {
            setQuery(event.target.value)
            setCustomSlug(null)
            setActiveIndex(0)
            setError('')
          }}
          onFocus={() => setFocused(true)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Enter' && (creating || showMenu)) {
              event.preventDefault()
              chooseActive()
            } else if (event.key === 'ArrowDown' && optionCount > 0) {
              event.preventDefault()
              setActiveIndex((current) => Math.min(current + 1, Math.max(optionCount - 1, 0)))
            } else if (event.key === 'ArrowUp' && optionCount > 0) {
              event.preventDefault()
              setActiveIndex((current) => Math.max(current - 1, 0))
            } else if (event.key === 'Escape' && showMenu) {
              event.preventDefault()
              event.stopPropagation()
              setQuery('')
              setSearch(null)
            } else if (event.key === 'Backspace' && !creating && !query && selectedIds.length > 0) {
              removeTag(selectedIds[selectedIds.length - 1])
            }
          }}
        />
      </div>

      {showMenu ? (
        <div className="inline-tags-field__menu">
          {loading ? (
            <div role="status" className="inline-tags-field__menu-row is-muted">
              Searching…
            </div>
          ) : null}
          <div id="inline-tags-options" role="listbox" aria-label="Tag suggestions">
            {!loading &&
              availableOptions.map((tag, index) => (
                <button
                  type="button"
                  role="option"
                  id={`inline-tags-option-${index}`}
                  aria-selected={index === activeIndex}
                  tabIndex={-1}
                  className={`inline-tags-field__menu-row ${index === activeIndex ? 'is-active' : ''}`}
                  key={String(tag.id)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => applySelection(tag)}
                >
                  <bdi>{labelFor(tag)}</bdi>
                  {tag.slug ? <span className="inline-tags-field__slug">{tag.slug}</span> : null}
                </button>
              ))}
            {!loading && canCreate ? (
              <button
                type="button"
                role="option"
                id={`inline-tags-option-${availableOptions.length}`}
                aria-selected={activeIndex === availableOptions.length}
                tabIndex={-1}
                className={`inline-tags-field__menu-row inline-tags-field__create ${activeIndex === availableOptions.length ? 'is-active' : ''}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void createAndSelect()}
              >
                Create “{normalizedQuery}”
              </button>
            ) : null}
          </div>
          {searchFailed ? (
            <div role="status" className="inline-tags-field__menu-row is-muted">
              Could not search tags. Change your search to try again.
            </div>
          ) : null}
          {!loading && !searchFailed && !canCreate && availableOptions.length === 0 ? (
            <div role="status" className="inline-tags-field__menu-row is-muted">
              Already selected
            </div>
          ) : null}
        </div>
      ) : null}

      {customSlug !== null ? (
        <div className="inline-tags-field__address">
          <label className="field-label" htmlFor="inline-tags-slug">
            Tag web address
          </label>
          <input
            id="inline-tags-slug"
            ref={slugInputRef}
            type="text"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="morning-light"
            aria-describedby={
              error ? 'inline-tags-slug-hint inline-tags-error' : 'inline-tags-slug-hint'
            }
            value={customSlug}
            readOnly={creating}
            onChange={(event) => {
              setCustomSlug(event.target.value)
              setError('')
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                if (contentSlug(customSlug)) void createAndSelect()
              }
            }}
          />
          <p id="inline-tags-slug-hint" className="field-description">
            Use English words separated by hyphens.
          </p>
          <div className="inline-tags-field__address-actions">
            <button
              className="ai-slug-field__button"
              type="button"
              disabled={creating || !contentSlug(customSlug)}
              onClick={() => void createAndSelect()}
            >
              Create tag
            </button>
            <button
              className="ai-slug-field__button"
              type="button"
              disabled={creating}
              onClick={() => {
                setCustomSlug(null)
                setError('')
                inputRef.current?.focus()
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {creating ? (
        <p className="field-description" role="status">
          Creating tag…
        </p>
      ) : null}
      {error ? (
        <p
          id="inline-tags-error"
          className="field-description inline-tags-field__error"
          role="status"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}
