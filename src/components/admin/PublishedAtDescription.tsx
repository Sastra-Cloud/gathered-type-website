'use client'

import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import type { DateFieldDescriptionClientComponent } from 'payload'
import React from 'react'

import { snapToHalfHour } from '@/lib/post-schedule'

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Phnom_Penh',
  dateStyle: 'medium',
  timeStyle: 'short',
})

export const PublishedAtDescription: DateFieldDescriptionClientComponent = () => {
  const value = useFormFields(([fields]) => fields.publishedAt?.value as string | undefined)
  const scheduledAt = useFormFields(
    ([fields]) => fields.scheduledPublishAt?.value as string | undefined,
  )
  const { hasPublishedDoc } = useDocumentInfo()

  if (!value) {
    return <p className="field-description">Leave blank to publish when you click Publish.</p>
  }

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return <p className="field-description">Choose a valid date and time.</p>
  }

  if (date.getTime() > Date.now()) {
    const slot = snapToHalfHour(date)
    const saved = Boolean(scheduledAt && new Date(scheduledAt).getTime() === slot.getTime())
    return (
      <p className="field-description">
        {saved ? 'This post is scheduled for ' : 'Choose Schedule Post for '}
        <time dateTime={slot.toISOString()}>{formatter.format(slot)}</time> Phnom Penh time.
        {slot.getTime() !== date.getTime() && ' Publication times round to the nearest half hour.'}
      </p>
    )
  }

  return (
    <p className="field-description">
      {hasPublishedDoc
        ? 'Choose Publish changes to update the live post.'
        : 'Choose Publish to make this post public now.'}
    </p>
  )
}
