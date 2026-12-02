import { de } from "./de"
import { en, type MessageKey, type Messages } from "./en"

export const LOCALES = ["en", "de"] as const
export type Locale = (typeof LOCALES)[number]
export const LOCALE_COOKIE = "opngw_locale"

export const MESSAGES: Record<Locale, Messages> = { en, de }

export type Translate = (
  key: MessageKey,
  vars?: Record<string, string | number>
) => string

/** Builds a translate function for a message table; `{name}` placeholders are replaced. */
export function translator(messages: Messages): Translate {
  return (key, vars) =>
    Object.entries(vars ?? {}).reduce(
      (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
      messages[key]
    )
}

export function isLocale(value: string | undefined): value is Locale {
  return LOCALES.includes(value as Locale)
}

export type { MessageKey, Messages }
