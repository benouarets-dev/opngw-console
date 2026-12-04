"use client"

import { AlertTriangleIcon, RotateCwIcon } from "lucide-react"

import { EmptyState } from "@/components/opngw/empty-state"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"

/** A page failed to load: what happened, and a retry. */
export default function ConsoleError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { t } = useI18n()
  return (
    <EmptyState
      icon={AlertTriangleIcon}
      title={t("error.title")}
      description={error.digest ? `Error ${error.digest}` : undefined}
    >
      <Button variant="outline" onClick={reset}>
        <RotateCwIcon data-icon="inline-start" />
        {t("common.retry")}
      </Button>
    </EmptyState>
  )
}
