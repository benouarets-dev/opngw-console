import { ChevronDownIcon, KeyRoundIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/action-form"
import { CheckboxField, TextField } from "@/components/field"
import { PasskeyForm } from "@/components/passkey-form"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getT } from "@/lib/i18n/server"
import { safeNext } from "@/lib/next"

import { loginFinish, loginStart, recoveryLogin } from "../actions"

export const metadata: Metadata = { title: "Sign in" }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>
}) {
  const [t, query] = await Promise.all([getT(), searchParams])
  const { error } = query
  const next = safeNext(query.next)
  return (
    <div className="[&_form>button[type=submit]]:h-10 [&_form>button[type=submit]]:justify-start [&_form>button[type=submit]]:gap-3">
      <Card className="gap-0 rounded-none bg-transparent py-0 ring-0 [--card-spacing:--spacing(7)] sm:[--card-spacing:--spacing(9)]">
        <CardHeader className="justify-items-start gap-0 pt-8 text-left sm:pt-9">
          <div className="mb-6">
            {/* eslint-disable-next-line @next/next/no-img-element -- local wordmark with explicit dimensions */}
            <img
              src="/brand/opngw-black.png"
              alt="opngw"
              width={3446}
              height={614}
              className="h-[22px] w-auto dark:hidden"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- local wordmark with explicit dimensions */}
            <img
              src="/brand/opngw-white.png"
              alt="opngw"
              width={3446}
              height={614}
              className="hidden h-[22px] w-auto dark:block"
            />
          </div>
          <CardTitle>
            <h1 className="text-[1.25rem] leading-tight font-semibold tracking-[-0.02em]">
              {t("auth.signInTitle")}
            </h1>
          </CardTitle>
          <CardDescription className="mt-1.5 text-sm leading-relaxed">
            {t("auth.signInHint")}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6 pb-8 sm:pb-9">
          {error === "sso" && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              {t("sso.failed")}
            </p>
          )}
          <PasskeyForm
            mode="get"
            start={loginStart}
            finish={loginFinish.bind(null, next)}
            submit={
              <>
                <KeyRoundIcon aria-hidden="true" className="size-4 shrink-0" />
                {t("auth.continue")}
              </>
            }
          >
            {next && <input type="hidden" name="next" value={next} />}
            <TextField
              name="email"
              type="email"
              label={t("common.email")}
              autoComplete="username webauthn"
              className="h-10"
              required
              autoFocus
            />
            <CheckboxField
              name="stay_signed_in"
              label={t("auth.staySignedIn")}
              defaultChecked
            />
          </PasskeyForm>
          <details className="group mt-6 text-sm">
            <summary className="flex cursor-pointer list-none items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
              <span>{t("recovery.useCode")}</span>
              <ChevronDownIcon
                aria-hidden="true"
                className="size-3.5 transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="mt-3 rounded-xl border border-border/75 bg-muted/35 p-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
              <ActionForm
                action={recoveryLogin}
                submit={t("recovery.signIn")}
                variant="outline"
              >
                <TextField
                  id="recovery-email"
                  name="email"
                  type="email"
                  label={t("common.email")}
                  autoComplete="username"
                  className="h-10"
                  required
                />
                <TextField
                  id="recovery-code"
                  name="code"
                  label={t("recovery.code")}
                  autoComplete="one-time-code"
                  className="h-10"
                  required
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                />
                <CheckboxField
                  id="recovery-stay"
                  name="stay_signed_in"
                  label={t("auth.staySignedIn")}
                />
              </ActionForm>
            </div>
          </details>
        </CardContent>
      </Card>
    </div>
  )
}
