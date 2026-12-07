"use client"

import { SmartphoneIcon } from "lucide-react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"
import { handoffOpenedKey, handoffOrder } from "@/lib/mfa-view"

type Links = { app: string; authenticator: string } | null

/**
 * Same-device approval on a phone (opngw ADR-0163 addendum): opens the waiting sign-in in the
 * app the person used last (`apps` of `/auth/mfa`, else the opngw app) through a one-time
 * handoff link, which the app confirms with Face ID. The page opens
 * the link by itself at most once per challenge (a ref callback, no effect); the buttons fetch a
 * fresh link each time, since every link is used once and valid two minutes.
 */
export function SameDeviceApprove({
  challenge,
  apps,
  links,
}: {
  challenge: string
  apps: readonly string[] | null | undefined
  links: (challenge: string) => Promise<Links>
}) {
  const [first, second] = handoffOrder(apps)
  const { t } = useI18n()
  const [failed, setFailed] = React.useState(false)
  const [pending, startTransition] = React.useTransition()

  const open = React.useCallback(
    (which: "app" | "authenticator") => {
      startTransition(async () => {
        const answer = await links(challenge)
        if (!answer) {
          setFailed(true)
          return
        }
        setFailed(false)
        window.location.href = answer[which]
      })
    },
    [challenge, links]
  )

  const autoOpen = React.useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return
      const key = handoffOpenedKey(challenge)
      try {
        if (window.sessionStorage.getItem(key)) return
        window.sessionStorage.setItem(key, "1")
      } catch {
        // Without storage the page cannot remember it, so it does not open the link by itself.
        return
      }
      open(first)
    },
    [challenge, first, open]
  )

  return (
    <div ref={autoOpen} className="flex w-full flex-col gap-2">
      <Button
        type="button"
        className="w-full"
        disabled={pending}
        onClick={() => open(first)}
      >
        <SmartphoneIcon data-icon="inline-start" />
        {t(
          first === "app" ? "mfa.sameDevice" : "mfa.sameDeviceInAuthenticator"
        )}
      </Button>
      <Button
        type="button"
        variant="link"
        size="sm"
        disabled={pending}
        onClick={() => open(second)}
      >
        {t(
          second === "app"
            ? "mfa.sameDeviceUseApp"
            : "mfa.sameDeviceAuthenticator"
        )}
      </Button>
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          {t("mfa.sameDeviceFailed")}
        </p>
      )}
    </div>
  )
}
