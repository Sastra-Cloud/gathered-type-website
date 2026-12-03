import type { en } from './en'

export type MessageKey = keyof typeof en

export type MessageCatalog = Record<MessageKey, string>
