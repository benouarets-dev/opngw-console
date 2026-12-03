"use client"

import { AlertCircleIcon } from "lucide-react"
import * as React from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/lib/i18n/client"
import type { Ceremony, FormState } from "@/lib/types"
import { createPasskey, getPasskey, passkeysSupported } from "@/lib/webauthn"

type Started =
  | { ok: true; ceremony: Ceremony }
  | { ok: true; redirect: string }
  | { ok: false; error: string }

/**
 * Runs a passkey ceremony: start (Server Action) → browser prompt → finish (Server Action, which
 * redirects on success). Accounts bound to an identity provider are sent there instead. A
 * cancelled prompt can be retried from a click without a new server round trip (Safari only
 * opens the prompt within a user gesture).
 */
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
  const [retry, setRetry] = React.useState<Ceremony>()
  const [pending, startTransition] = React.useTransition()

  async function prompt(ceremony: Ceremony) {
    let credential: unknown
    try {
      credential =
        mode === "create"
          ? await createPasskey(ceremony.options)
          : await getPasskey(ceremony.options)
    } catch (e) {
      const name = e instanceof DOMException ? e.name : ""
      if (name === "SecurityError") setError(t("auth.ceremonyWrongOrigin"))
      else if (name === "InvalidStateError") setError(t("auth.passkeyExists"))
      else {
        setError(t("auth.ceremonyCancelled"))
        setRetry(ceremony)
      }
      return
    }
    setRetry(undefined)
    const result = await finish(ceremony.ceremony_id, credential)
    if (result?.error) setError(result.error)
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setError(undefined)
    setRetry(undefined)
    startTransition(async () => {
      const started = await start(formData)
      if (!started.ok) {
        setError(started.error)
        return
      }
      if ("redirect" in started) {
        window.location.assign(started.redirect)
        return
      }
      if (!passkeysSupported()) {
        setError(t("auth.noPasskeySupport"))
        return
      }
      await prompt(started.ceremony)
    })
  }

  function onRetry() {
    if (!retry) return
    setError(undefined)
    startTransition(() => prompt(retry))
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {children}
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={pending}
        aria-busy={pending}
      >
        {pending && <Spinner data-icon="inline-start" />}
        {submit}
      </Button>
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertCircleIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {retry && (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          onClick={onRetry}
          disabled={pending}
        >
          {t("auth.ceremonyRetry")}
        </Button>
      )}
    </form>
  )
}
