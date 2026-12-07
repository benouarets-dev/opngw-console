"use client"

import { AlertTriangleIcon, PauseCircleIcon, RotateCwIcon } from "lucide-react"

import { useDeletion } from "@/components/deletion/deletion-context"
import { EmptyState } from "@/components/opngw/empty-state"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"

/**
 * A tenant page failed to load. A tenant suspended for its deletion answers most requests with
 * 423 `scheduled_for_deletion`: the page says so instead of a bare error.
 */
export default function TenantError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { t } = useI18n()
  const deletion = useDeletion()
  if (deletion?.suspend)
    return (
      <EmptyState
        icon={PauseCircleIcon}
        variant="permission"
        title={t("deletion.suspendedTitle")}
        description={t("deletion.suspendedPage")}
      />
    )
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
