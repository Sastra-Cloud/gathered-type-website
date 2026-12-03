'use client'

import { PublishButton, useDocumentInfo, useField } from '@payloadcms/ui'
import type { PublishButtonClientProps } from 'payload'
import React from 'react'

function isFuture(value: unknown) {
  if (typeof value !== 'string') return false
  const time = new Date(value).getTime()
  return Number.isFinite(time) && time > Date.now()
}

export function SchedulePublishButton(props: PublishButtonClientProps) {
  const { value } = useField<string>({ path: 'publishedAt' })
  const { hasPublishedDoc } = useDocumentInfo()

  return <PublishButton {...props} label={isFuture(value) ? 'Schedule Post' : hasPublishedDoc ? 'Publish changes' : 'Publish'} />
}
