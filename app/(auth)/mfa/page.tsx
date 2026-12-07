import {
  AlertCircleIcon,
  LogOutIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  SmartphoneIcon,
} from "lucide-react"
import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { AppPairing } from "@/components/auth/app-pairing"
import { MfaWait } from "@/components/auth/mfa-wait"
import { RetryCountdown } from "@/components/auth/retry-countdown"
import { SameDeviceApprove } from "@/components/auth/same-device-approve"
import { Logo } from "@/components/brand"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { signOut } from "@/app/actions"
import { createPairing, pairingStatus } from "@/app/(console)/settings/actions"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { isMobileAgent, requestView } from "@/lib/mfa-view"
import { safeNext } from "@/lib/next"

import { handoffLinks, requestChallenge } from "./actions"

/** The browser's view of a sign-in waiting for the opngw app (opngw ADR-0163 §5). */
interface MfaState {
  state: "none" | "challenge" | "enroll" | "denied"
  account: string
  enrolled: boolean
  /** App kinds registered for sign-in requests, the most recently used first. */
  apps?: ("app" | "authenticator")[]
  challenge: {
    id: string
    number: number
    status: "pending" | "approved" | "denied" | "expired"
    expires_at: string
  } | null
  /** Seconds until a new request is possible while at the rate limit. */
  retry_after: number | null
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("mfa.title") }
}

/**
 * Sign-in approval: the number to pick in the opngw app while the session waits, a new request
 * after expiry, or, for admins without an app, connecting one first.
 */
export default async function MfaPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  const [t, query, head] = await Promise.all([getT(), searchParams, headers()])
  const next = safeNext(query.next)
  let mfa: MfaState
  try {
    mfa = await control<MfaState>("/auth/mfa")
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login")
    throw error
  }
  if (mfa.state === "none") redirect(next ?? "/")

  const challenge = mfa.challenge
  const view = requestView(mfa)
  const waiting = view.kind === "waiting"
  // On a phone the app may sit on the same device: offer the handoff link (ADR-0163 addendum).
  const mobile = isMobileAgent(head.get("user-agent"))
  const ask = requestChallenge.bind(null, next)
  // The rate limit shows as the countdown alone (the control plane's retry_after).
  const errorText =
    query.error && query.error !== "rate_limited" && view.kind !== "retry"
      ? t("mfa.requestFailed")
      : null

  return (
    <>
      <CardHeader className="gap-2">
        <Logo className="mb-4 h-5.5" />
        <CardTitle>
          <h1 className="text-xl font-semibold tracking-tight">
            {mfa.state === "enroll" ? t("mfa.enrollTitle") : t("mfa.title")}
          </h1>
        </CardTitle>
        <CardDescription>{mfa.account}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {errorText && (
          <Alert variant="destructive" role="alert">
            <AlertCircleIcon />
            <AlertDescription>{errorText}</AlertDescription>
          </Alert>
        )}

        {waiting && challenge && (
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="text-sm text-muted-foreground">{t("mfa.pickHint")}</p>
            <output
              aria-label={t("mfa.numberLabel")}
              className="font-mono text-6xl font-semibold tracking-tight tabular-nums"
            >
              {challenge.number}
            </output>
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <SmartphoneIcon className="size-3.5" />
              {t("mfa.waiting")}
            </p>
            {mobile && (
              <SameDeviceApprove
                key={challenge.id}
                challenge={challenge.id}
                apps={mfa.apps}
                links={handoffLinks}
              />
            )}
            <MfaWait />
          </div>
        )}

        {view.kind === "retry" && (
          <RetryCountdown
            seconds={view.seconds}
            action={ask}
            label={
              mfa.state === "enroll" ? t("mfa.sendFirst") : t("mfa.sendAgain")
            }
          />
        )}

        {view.kind === "ask" && view.reason !== "first" && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              {view.reason === "expired"
                ? t("mfa.expired")
                : t("mfa.noRequest")}
            </p>
            <form action={ask}>
              <Button type="submit" className="w-full">
                <RefreshCwIcon data-icon="inline-start" />
                {t("mfa.sendAgain")}
              </Button>
            </form>
          </div>
        )}

        {mfa.state === "denied" && (
          <Alert variant="destructive" role="alert">
            <ShieldAlertIcon />
            <AlertDescription>{t("mfa.denied")}</AlertDescription>
          </Alert>
        )}

        {mfa.state === "enroll" && (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              {t("mfa.enrollHint")}
            </p>
            {view.kind === "retry" ? null : mfa.enrolled ? (
              <form action={ask}>
                <Button type="submit" className="w-full">
                  <SmartphoneIcon data-icon="inline-start" />
                  {t("mfa.sendFirst")}
                </Button>
              </form>
            ) : (
              <>
                <AppPairing
                  client="app"
                  create={createPairing}
                  status={pairingStatus}
                />
                <p className="text-xs text-muted-foreground">
                  {t("mfa.enrollAfter")}
                </p>
                <MfaWait />
              </>
            )}
          </div>
        )}

        <form action={signOut} className="border-t pt-4">
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            className="w-full text-muted-foreground"
          >
            <LogOutIcon data-icon="inline-start" />
            {t("mfa.signOut")}
          </Button>
        </form>
      </CardContent>
    </>
  )
}
