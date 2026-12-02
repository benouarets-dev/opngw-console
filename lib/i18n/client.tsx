"use client"

import * as React from "react"

import { MESSAGES, translator, type Locale, type Translate } from "."

const I18nContext = React.createContext<{
  locale: Locale
  t: Translate
} | null>(null)

/** Provides the locale chosen on the server to client components. */
export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale
  children: React.ReactNode
}) {
  const value = React.useMemo(
    () => ({ locale, t: translator(MESSAGES[locale]) }),
    [locale]
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const value = React.useContext(I18nContext)
  if (!value) throw new Error("useI18n must be used within I18nProvider")
  return value
}
