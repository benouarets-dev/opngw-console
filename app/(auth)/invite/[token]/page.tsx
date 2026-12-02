import { MailIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/action-form"
import { PasskeyForm } from "@/components/passkey-form"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"

import { inviteAccept, inviteFinish, inviteStart } from "../../actions"

export const metadata: Metadata = { title: "Invitation" }

interface Preview {
  organization_name: string
  email: string
  existing_user: boolean
  expires_at: string
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const t = await getT()
  const preview = await control<Preview>(
    `/invitations/${encodeURIComponent(token)}`
  ).catch(() => null)
  if (!preview) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-center gap-2">
            <MailIcon
              className="size-6 shrink-0 text-muted-foreground"
              aria-hidden
            />
            {t("error.notFound")}
          </CardTitle>
          <CardDescription>{t("invite.invalid")}</CardDescription>
        </CardHeader>
      </Card>
    )
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-center gap-2">
          <MailIcon
            className="size-6 shrink-0 text-muted-foreground"
            aria-hidden
          />
          {t("invite.title", { organization: preview.organization_name })}
        </CardTitle>
        <CardDescription>
          {t("invite.hint", { email: preview.email })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {preview.existing_user ? (
          <div className="flex flex-col gap-4 text-sm">
            <p className="text-muted-foreground">{t("invite.existing")}</p>
            <ActionForm
              action={inviteAccept.bind(null, token)}
              submit={t("invite.accept")}
            />
          </div>
        ) : (
          <PasskeyForm
            mode="create"
            start={inviteStart.bind(null, token)}
            finish={inviteFinish.bind(null, token)}
            submit={t("invite.create")}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="display_name">{t("setup.displayName")}</Label>
              <Input
                id="display_name"
                name="display_name"
                autoComplete="name"
                required
              />
            </div>
          </PasskeyForm>
        )}
      </CardContent>
    </Card>
  )
}
