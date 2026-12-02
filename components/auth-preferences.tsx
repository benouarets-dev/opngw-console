"use client"

import { MoonIcon, SunIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"

import { setLocale } from "@/app/actions"
import { Button } from "@/components/ui/button"
import { NativeSelect } from "@/components/ui/native-select"
import { useI18n } from "@/lib/i18n/client"

export function AuthPreferences() {
  const { locale, t } = useI18n()
  const { resolvedTheme, setTheme } = useTheme()
  const router = useRouter()

  return (
    <div className="flex items-center justify-center gap-2">
      <NativeSelect
        className="[&_select]:h-8 [&_select]:min-w-28 [&_select]:text-xs"
        aria-label={t("nav.language")}
        value={locale}
        onChange={async (event) => {
          const data = new FormData()
          data.set("locale", event.target.value)
          await setLocale(data)
          router.refresh()
        }}
      >
        <option value="en">English</option>
        <option value="de">Deutsch</option>
      </NativeSelect>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        className="size-8"
        aria-label={t("nav.theme")}
        title={t("nav.theme")}
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      >
        <SunIcon aria-hidden="true" className="hidden size-4 dark:block" />
        <MoonIcon aria-hidden="true" className="size-4 dark:hidden" />
      </Button>
    </div>
  )
}
