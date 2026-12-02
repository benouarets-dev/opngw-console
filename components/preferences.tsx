"use client"

import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import * as React from "react"

import { setLocale } from "@/app/actions"
import { NativeSelect } from "@/components/ui/native-select"
import { useI18n } from "@/lib/i18n/client"
import { LOCALES, type Locale } from "@/lib/i18n"

const LANGUAGE_NAMES: Record<Locale, string> = { de: "Deutsch", en: "English" }

/** Language of the console (cookie), applied right away. */
export function LanguageSelect({ locale }: { locale: Locale }) {
  const { t } = useI18n()
  const router = useRouter()
  return (
    <NativeSelect
      aria-label={t("nav.language")}
      defaultValue={locale}
      onChange={async (event) => {
        const data = new FormData()
        data.set("locale", event.target.value)
        await setLocale(data)
        router.refresh()
      }}
    >
      {LOCALES.map((l) => (
        <option key={l} value={l}>
          {LANGUAGE_NAMES[l]}
        </option>
      ))}
    </NativeSelect>
  )
}

const noSubscribe = () => () => {}

/** Light, dark or the system setting. */
export function ThemeSelect() {
  const { t } = useI18n()
  const { theme, setTheme } = useTheme()
  // The stored theme is only known in the browser.
  const mounted = React.useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false
  )
  return (
    <NativeSelect
      aria-label={t("settings.appearance")}
      value={mounted ? (theme ?? "system") : "system"}
      onChange={(event) => setTheme(event.target.value)}
    >
      <option value="system">{t("settings.themeSystem")}</option>
      <option value="light">{t("settings.themeLight")}</option>
      <option value="dark">{t("settings.themeDark")}</option>
    </NativeSelect>
  )
}
