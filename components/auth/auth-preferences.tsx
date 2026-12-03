"use client"

import { MoonIcon, SunIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"

import { setLocale } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { useI18n } from "@/lib/i18n/client"

/** Language and theme on the sign-in pages (there is no user menu yet). */
export function AuthPreferences() {
  const { locale, t } = useI18n()
  const { resolvedTheme, setTheme } = useTheme()
  const router = useRouter()
  return (
    <div className="flex items-center justify-center gap-2">
      <NativeSelect
        size="sm"
        aria-label={t("nav.language")}
        value={locale}
        onChange={async (event) => {
          const data = new FormData()
          data.set("locale", event.target.value)
          await setLocale(data)
          router.refresh()
        }}
      >
        <NativeSelectOption value="en">English</NativeSelectOption>
        <NativeSelectOption value="de">Deutsch</NativeSelectOption>
      </NativeSelect>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("nav.theme")}
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      >
        <SunIcon className="hidden dark:block" />
        <MoonIcon className="dark:hidden" />
      </Button>
    </div>
  )
}
