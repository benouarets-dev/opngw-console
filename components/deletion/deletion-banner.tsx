import { CalendarClockIcon } from "lucide-react"

import { Countdown } from "@/components/deletion/countdown"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import type { Translate } from "@/lib/i18n"
import type { DeletionView } from "@/lib/types"

/**
 * The tenant (or its organization) is scheduled for deletion (opngw ADR-0164 addendum): the date
 * with a countdown, and what the suspension means when it is suspended.
 */
export function DeletionBanner({
  t,
  locale,
  deletion,
}: {
  t: Translate
  locale: string
  deletion: DeletionView
}) {
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(deletion.run_at))
  const running = deletion.state === "running"
  return (
    <Alert
      variant="destructive"
      role="status"
      className="border-destructive/50"
    >
      <CalendarClockIcon />
      <AlertTitle className="flex flex-wrap items-center gap-x-2">
        {running ? (
          t("deletion.running")
        ) : (
          <>
            {deletion.kind === "organization"
              ? t("deletion.organizationScheduled", { date })
              : t("deletion.scheduled", { date })}
            <span aria-hidden>—</span>
            <Countdown
              runAt={deletion.run_at}
              secondsLeft={deletion.seconds_left}
              className="font-mono tabular-nums"
            />
          </>
        )}
      </AlertTitle>
      {deletion.suspend && (
        <AlertDescription>{t("deletion.suspended")}</AlertDescription>
      )}
    </Alert>
  )
}
