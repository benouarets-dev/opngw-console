import { MailCheckIcon, SendIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { TextField } from "@/components/page/fields"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { EmailDestination } from "@/lib/types"

import {
  addDestination,
  deleteDestination,
  resendDestination,
} from "../../actions"
import { loadEmail, NotConfigured } from "../../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.destinationsTitle") }
}

const TONE: Record<EmailDestination["status"], Tone> = {
  pending: "warning",
  verified: "success",
  expired: "danger",
}

/** Destination addresses: mail is forwarded only to addresses that confirmed a verification mail. */
export default async function DestinationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const [{ entry }, t, locale, list] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<{ destinations: EmailDestination[]; total: number }>(
      `/tenants/${tenant}/email/routing/destinations?offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  if (!list) {
    return (
      <>
        <PageHeader title={t("email.destinationsTitle")} />
        <NotConfigured routing />
      </>
    )
  }
  return (
    <>
      <PageHeader
        title={t("email.destinationsTitle")}
        description={t("email.destinationsHint")}
      />
      {writable && (
        <ActionForm
          action={addDestination.bind(null, tenant)}
          submit={t("email.addDestination")}
          title={t("email.addDestination")}
          description={t("email.addDestinationHint")}
          success={t("email.verificationSent")}
        >
          <TextField
            name="address"
            label={t("email.destinationAddress")}
            type="email"
            required
            placeholder="me@example.net"
          />
        </ActionForm>
      )}
      <ResourceList
        id="email-destinations"
        columns={[
          { id: "address", header: t("email.address") },
          { id: "status", header: t("common.status") },
          { id: "sent", header: t("email.sentAt") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("email.emptyDestinations")}
        emptyIcon={MailCheckIcon}
        rows={list.destinations.map((d) => ({
          id: d.id,
          cells: {
            address: (
              <NameCell icon={MailCheckIcon}>
                <code className="font-mono">{d.address}</code>
              </NameCell>
            ),
            status: (
              <StatusBadge tone={TONE[d.status]}>
                {t(`email.destinationStatus.${d.status}`)}
              </StatusBadge>
            ),
            sent: d.verified_at
              ? t("email.verifiedAt", {
                  at: date.format(new Date(d.verified_at)),
                })
              : d.sent_at
                ? date.format(new Date(d.sent_at))
                : "–",
            actions: writable ? (
              <div className="flex justify-end gap-1">
                {d.status !== "verified" && (
                  <ActionForm
                    action={resendDestination.bind(null, tenant, d.id)}
                    submit={t("email.resend")}
                    icon={<SendIcon />}
                    variant="ghost"
                    size="sm"
                    success={t("email.verificationSent")}
                  />
                )}
                <ActionForm
                  action={deleteDestination.bind(null, tenant, d.id)}
                  submit={t("email.deleteDestination")}
                  confirm={t("email.deleteDestinationConfirm", {
                    address: d.address,
                  })}
                  icon={<Trash2Icon />}
                  variant="destructive"
                  size="sm"
                />
              </div>
            ) : null,
          },
        }))}
        footer={<Pager page={page} total={list.total} />}
      />
    </>
  )
}
