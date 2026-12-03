import { SmartphoneIcon } from "lucide-react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { Me } from "@/lib/types"

import { appRequest } from "./params"

export const metadata: Metadata = { title: "Sign in to the app" }

/**
 * Sign-in of the mobile app (ADR-0078), opened by the app in the system's authentication browser:
 * the signed-in person allows or denies it; the answer goes back to the app by redirect.
 */
export default async function AppAuthorize({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [t, query] = await Promise.all([getT(), searchParams])
  const app = appRequest(query)
  if (!app) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("appAuth.invalidTitle")}</CardTitle>
          <CardDescription>{t("appAuth.invalid")}</CardDescription>
        </CardHeader>
      </Card>
    )
  }
  const me = await control<Me>("/me").catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  })
  if (!me) {
    const here = `/app/authorize?${new URLSearchParams(
      Object.entries(query).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string"
      )
    )}`
    redirect(`/login?next=${encodeURIComponent(here)}`)
  }
  const hidden = {
    redirect_uri: "opngw://auth",
    code_challenge: app.challenge,
    code_challenge_method: "S256",
    state: app.state,
    name: app.name,
  }
  return (
    <Card className="gap-0 rounded-none bg-transparent py-0 ring-0 [--card-spacing:--spacing(7)] sm:[--card-spacing:--spacing(9)]">
      <CardHeader className="justify-items-start gap-0 pt-8 text-left sm:pt-9">
        <SmartphoneIcon
          aria-hidden="true"
          className="mb-5 size-7 text-muted-foreground"
        />
        <CardTitle>
          <h1 className="text-[1.25rem] leading-tight font-semibold tracking-[-0.02em]">
            {t("appAuth.title")}
          </h1>
        </CardTitle>
        <CardDescription className="mt-1.5 text-sm leading-relaxed">
          {t("appAuth.question", { name: app.name, email: me.user.email })}
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-6 pb-8 sm:pb-9">
        <form
          method="post"
          action="/app/authorize/decide"
          className="grid gap-2"
        >
          {Object.entries(hidden).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {/* Button, not buttonVariants(): the variants live in a client module, which the server
              cannot call. */}
          <Button
            type="submit"
            name="decision"
            value="allow"
            className="h-10 w-full"
          >
            {t("appAuth.allow")}
          </Button>
          <Button
            type="submit"
            name="decision"
            value="deny"
            variant="outline"
            className="h-10 w-full"
          >
            {t("appAuth.deny")}
          </Button>
        </form>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          {t("appAuth.hint")}
        </p>
      </CardContent>
    </Card>
  )
}
