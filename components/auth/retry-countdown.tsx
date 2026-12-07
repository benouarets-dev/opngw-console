"use client"

import { RefreshCwIcon, TimerIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"
import { countdown } from "@/lib/mfa-view"

/**
 * "Next request possible in m:ss" while the account is at the rate limit (opngw ADR-0163 §5),
 * with the request button disabled until the countdown ends. The clock ticks as long as the
 * subscription lives (no effect); at zero the page is rendered again.
 */
export function RetryCountdown({
  seconds,
  action,
  label,
}: {
  seconds: number
  action: () => Promise<void>
  label: string
}) {
  const { t } = useI18n()
  const router = useRouter()
  const [deadline] = React.useState(() => Date.now() + seconds * 1000)
  const left = React.useSyncExternalStore(
    React.useCallback(
      (notify: () => void) => {
        const timer = window.setInterval(() => {
          notify()
          if (Date.now() >= deadline) {
            window.clearInterval(timer)
            router.refresh()
          }
        }, 1000)
        return () => window.clearInterval(timer)
      },
      [deadline, router]
    ),
    () => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)),
    () => seconds
  )
  return (
    <div className="flex flex-col gap-4">
      <p
        className="flex items-center gap-2 text-sm text-muted-foreground"
        aria-live="polite"
        role="status"
      >
        <TimerIcon className="size-4" />
        {t("mfa.retryIn", { time: countdown(left) })}
      </p>
      <form action={action}>
        <Button type="submit" className="w-full" disabled={left > 0}>
          <RefreshCwIcon data-icon="inline-start" />
          {label}
        </Button>
      </form>
    </div>
  )
}
