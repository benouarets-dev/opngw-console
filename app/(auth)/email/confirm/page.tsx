import { MailCheckIcon, MailXIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { AuthHeading } from "@/components/auth/auth-heading"
import { CardContent } from "@/components/ui/card"
import { control } from "@/lib/control"
import { getT } from "@/lib/i18n/server"

import { confirmDestination } from "./actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("emailConfirm.title") }
}

interface Confirmation {
  address: string
  status: "pending" | "verified" | "expired"
}

/**
 * The link of a destination's verification mail (opngw ADR-0111). Opening it changes nothing
 * (mail scanners open links); the button confirms.
 */
export default async function ConfirmDestinationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token = "" } = await searchParams
  const t = await getT()
  const found = token
    ? await control<Confirmation>(
        `/email/destinations/confirm?${new URLSearchParams({ token })}`
      ).catch(() => null)
    : null
  if (!found || found.status === "expired") {
    return (
      <AuthHeading
        icon={<MailXIcon />}
        title={found ? t("emailConfirm.expired") : t("error.notFound")}
        description={
          found ? t("emailConfirm.expiredHint") : t("emailConfirm.invalid")
        }
      />
    )
  }
  return (
    <>
      <AuthHeading
        icon={<MailCheckIcon />}
        title={t("emailConfirm.title")}
        description={t("emailConfirm.hint", { address: found.address })}
      />
      <CardContent>
        <ActionForm
          action={confirmDestination.bind(null, token)}
          submit={t("emailConfirm.confirm")}
          success={t("emailConfirm.done")}
        />
      </CardContent>
    </>
  )
}
