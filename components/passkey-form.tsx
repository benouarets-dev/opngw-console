"use client"

import * as React from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n/client"
import type { Ceremony, FormState } from "@/lib/types"
import { createPasskey, getPasskey, passkeysSupported } from "@/lib/webauthn"

type Started =
  | { ok: true; ceremony: Ceremony }
  | { ok: true; redirect: string }
  | { ok: false; error: string }

/** Runs a passkey ceremony: start (Server Action) → browser prompt → finish (Server Action). */
export function PasskeyForm({
  mode,
  start,
  finish,
  submit,
  children,
}: {
  mode: "create" | "get"
  start: (formData: FormData) => Promise<Started>
  finish: (ceremonyId: string, credential: unknown) => Promise<FormState>
  submit: React.ReactNode
  children?: React.ReactNode
}) {
  const { t } = useI18n()
  const [error, setError] = React.useState<string>()
  const [pending, startTransition] = React.useTransition()

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setError(undefined)
    startTransition(async () => {
      const started = await start(formData)
      if (!started.ok) {
        setError(started.error)
        return
      }
      // Accounts bound to an identity provider continue there (single sign-on).
      if ("redirect" in started) {
        window.location.assign(started.redirect)
        return
      }
      if (!passkeysSupported()) {
        setError(t("auth.noPasskeySupport"))
        return
      }
      let credential: unknown
      try {
        credential =
          mode === "create"
            ? await createPasskey(started.ceremony.options)
            : await getPasskey(started.ceremony.options)
      } catch {
        setError(t("auth.ceremonyCancelled"))
        return
      }
      const result = await finish(started.ceremony.ceremony_id, credential)
      if (result?.error) setError(result.error)
    })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {children}
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {submit}
      </Button>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </form>
  )
}
