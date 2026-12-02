"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"

export default function ConsoleError({
  reset,
}: {
  error: Error
  reset: () => void
}) {
  const { t } = useI18n()
  return (
    <Alert variant="destructive" className="max-w-xl">
      <AlertTitle>{t("error.title")}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        <Button variant="outline" size="sm" onClick={reset}>
          ↻
        </Button>
      </AlertDescription>
    </Alert>
  )
}
