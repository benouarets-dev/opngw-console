import { ShieldAlertIcon, SmartphoneIcon } from "lucide-react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthHeading } from "@/components/auth/auth-heading"
import { Button } from "@/components/ui/button"
import { CardContent } from "@/components/ui/card"
import { ApiError, control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import type { Me } from "@/lib/types"

import { APP_REDIRECT, appRequest } from "./params"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("appAuth.metaTitle") }
}

/**
 * Sign-in of the mobile app (ADR-0078), opened by the app in the system's authentication browser:
 * the signed-in person allows or denies it; the answer goes back to the app (decide/route.ts).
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
      <AuthHeading
        icon={<ShieldAlertIcon />}
        title={t("appAuth.invalidTitle")}
        description={t("appAuth.invalid")}
      />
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
    redirect_uri: APP_REDIRECT,
    code_challenge: app.challenge,
    code_challenge_method: "S256",
    state: app.state,
    name: app.name,
  }
  return (
    <>
      <AuthHeading
        icon={<SmartphoneIcon />}
        title={t("appAuth.title")}
        description={t("appAuth.question", {
          name: app.name,
          email: me.user.email,
        })}
      />
      <CardContent className="flex flex-col gap-4">
        {/* A plain form post: the route answers with a page that opens the app's scheme. */}
        <form
          method="post"
          action="/app/authorize/decide"
          className="grid gap-2"
        >
          {Object.entries(hidden).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <Button type="submit" name="decision" value="allow" size="lg">
            {t("appAuth.allow")}
          </Button>
          <Button
            type="submit"
            name="decision"
            value="deny"
            variant="outline"
            size="lg"
          >
            {t("appAuth.deny")}
          </Button>
        </form>
        <p className="text-xs text-muted-foreground">{t("appAuth.hint")}</p>
      </CardContent>
    </>
  )
}
