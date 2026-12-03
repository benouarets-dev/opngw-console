import { AlertCircleIcon, ChevronDownIcon, KeyRoundIcon } from "lucide-react"
import type { Metadata } from "next"

import { PasskeyForm } from "@/components/auth/passkey-form"
import { Logo } from "@/components/brand"
import { ActionForm } from "@/components/page/action-form"
import { CheckboxField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { getT } from "@/lib/i18n/server"
import { safeNext } from "@/lib/next"

import { loginFinish, loginStart, recoveryLogin } from "../actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("auth.signInTitle") }
}

/**
 * Sign-in: e-mail, then the passkey (or the account's identity provider); a recovery code as the
 * fallback. `next` (a path of this console) is where the person continues afterwards.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>
}) {
  const [t, query] = await Promise.all([getT(), searchParams])
  const next = safeNext(query.next)
  return (
    <>
      <CardHeader className="gap-2">
        <Logo className="mb-4 h-5.5" />
        <CardTitle>
          <h1 className="text-xl font-semibold tracking-tight">
            {t("auth.signInTitle")}
          </h1>
        </CardTitle>
        <CardDescription>{t("auth.signInHint")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {query.error === "sso" && (
          <Alert variant="destructive" role="alert">
            <AlertCircleIcon />
            <AlertDescription>{t("sso.failed")}</AlertDescription>
          </Alert>
        )}
        <PasskeyForm
          mode="get"
          start={loginStart}
          finish={loginFinish.bind(null, next)}
          submit={
            <>
              <KeyRoundIcon data-icon="inline-start" />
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
            required
            autoFocus
          />
          <CheckboxField
            name="stay_signed_in"
            label={t("auth.staySignedIn")}
            defaultChecked
          />
        </PasskeyForm>
        <Collapsible className="flex flex-col gap-3 border-t pt-4">
          <CollapsibleTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="group/recovery self-center text-muted-foreground"
              />
            }
          >
            {t("recovery.useCode")}
            <ChevronDownIcon
              data-icon="inline-end"
              className="transition-transform group-data-[panel-open]/recovery:rotate-180"
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="rounded-lg border bg-muted/30 p-4">
            <ActionForm
              action={recoveryLogin}
              submit={t("recovery.signIn")}
              variant="outline"
              success={false}
            >
              <TextField
                id="recovery-email"
                name="email"
                type="email"
                label={t("common.email")}
                autoComplete="username"
                required
              />
              <TextField
                id="recovery-code"
                name="code"
                label={t("recovery.code")}
                autoComplete="one-time-code"
                placeholder="XXXX-XXXX-XXXX-XXXX"
                className="font-mono"
                required
              />
              <CheckboxField
                id="recovery-stay"
                name="stay_signed_in"
                label={t("auth.staySignedIn")}
              />
            </ActionForm>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </>
  )
}
