import { MailIcon, MailXIcon } from "lucide-react"
import type { Metadata } from "next"

import { AuthHeading } from "@/components/auth/auth-heading"
import { PasskeyForm } from "@/components/auth/passkey-form"
import { ActionForm } from "@/components/page/action-form"
import { TextField } from "@/components/page/fields"
import { CardContent } from "@/components/ui/card"
import { control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"

import { inviteAccept, inviteFinish, inviteStart } from "../../actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("invite.metaTitle") }
}

interface Preview {
  organization_name: string
  email: string
  existing_user: boolean
  expires_at: string
}

/** An invitation to an organization: new people create their account with a passkey. */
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
      <AuthHeading
        icon={<MailXIcon />}
        title={t("error.notFound")}
        description={t("invite.invalid")}
      />
    )
  }
  return (
    <>
      <AuthHeading
        icon={<MailIcon />}
        title={t("invite.title", { organization: preview.organization_name })}
        description={t("invite.hint", { email: preview.email })}
      />
      <CardContent>
        {preview.existing_user ? (
          <div className="flex flex-col gap-4">
            <p className="text-muted-foreground">{t("invite.existing")}</p>
            <ActionForm
              action={inviteAccept.bind(null, token)}
              submit={t("invite.accept")}
              success={false}
            />
          </div>
        ) : (
          <PasskeyForm
            mode="create"
            start={inviteStart.bind(null, token)}
            finish={inviteFinish.bind(null, token)}
            submit={t("invite.create")}
          >
            <TextField
              name="display_name"
              label={t("setup.displayName")}
              autoComplete="name"
              required
              autoFocus
            />
          </PasskeyForm>
        )}
      </CardContent>
    </>
  )
}
