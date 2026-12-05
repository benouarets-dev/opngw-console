import { SendIcon, Trash2Icon, WebhookIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { EmailWebhook } from "@/lib/types"

import { deleteWebhook, testWebhook } from "../actions"
import { EVENT_TYPES, loadEmail, NotConfigured } from "../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.webhooksTitle") }
}

/** At most 10 per tenant, so the list needs no paging (ADR-0108 §12). */
const MAX_WEBHOOKS = 10

/**
 * Webhooks that receive delivery events, one signed `POST` per event, retried for about a day;
 * each shows its last success and last error.
 */
export default async function EmailWebhooksPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ entry }, t, locale, list, applications] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<{ webhooks: EmailWebhook[] }>(
      `/tenants/${tenant}/email/webhooks`
    ),
    load<{ applications: { id: string; name: string }[] }>(
      `/tenants/${tenant}/applications?limit=200`
    ).catch(() => ({ applications: [] })),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const add = writable && list && list.webhooks.length < MAX_WEBHOOKS && (
    <NewButton href={`/t/${tenant}/email/webhooks/new`}>
      {t("email.webhooks.new")}
    </NewButton>
  )
  const appName = (id: string) =>
    applications.applications.find((a) => a.id === id)?.name ?? id
  return (
    <>
      <PageHeader
        title={t("email.webhooksTitle")}
        description={t("email.webhooksHint")}
      >
        {add}
      </PageHeader>
      {list ? (
        <ResourceList
          id="email-webhooks"
          columns={[
            { id: "url", header: t("email.webhooks.url") },
            { id: "events", header: t("email.webhooks.events") },
            { id: "success", header: t("email.webhooks.lastSuccess") },
            { id: "error", header: t("email.webhooks.lastError") },
            { id: "actions", header: "", align: "right", className: "w-0" },
          ]}
          empty={t("email.webhooks.empty")}
          emptyDescription={t("email.webhooks.emptyHint")}
          emptyIcon={WebhookIcon}
          emptyAction={add}
          rows={list.webhooks.map((w) => ({
            id: w.id,
            cells: {
              url: (
                <NameCell
                  icon={WebhookIcon}
                  description={[
                    w.description,
                    w.application_id && appName(w.application_id),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                >
                  <code className="font-mono text-xs break-all">{w.url}</code>
                </NameCell>
              ),
              events:
                w.events.length >= EVENT_TYPES.length ? (
                  t("email.webhooks.allEvents")
                ) : (
                  <span className="text-xs">
                    {w.events.map((e) => t(`email.event.${e}`)).join(", ")}
                  </span>
                ),
              success: w.last_success_at
                ? date.format(new Date(w.last_success_at))
                : t("common.never"),
              error:
                w.last_error && w.last_error_at ? (
                  <div className="flex flex-col gap-1">
                    <StatusBadge tone="danger">
                      {date.format(new Date(w.last_error_at))}
                    </StatusBadge>
                    <span className="max-w-sm text-xs text-muted-foreground">
                      {w.last_error}
                    </span>
                  </div>
                ) : (
                  "–"
                ),
              actions: writable ? (
                <div className="flex justify-end gap-1">
                  <ActionForm
                    action={testWebhook.bind(null, tenant, w.id)}
                    submit={t("email.webhooks.test")}
                    icon={<SendIcon />}
                    variant="ghost"
                    success={t("email.webhooks.testDelivered")}
                  />
                  <ActionForm
                    action={deleteWebhook.bind(null, tenant, w.id)}
                    submit={t("email.webhooks.delete")}
                    confirm={t("email.webhooks.deleteConfirm", { url: w.url })}
                    icon={<Trash2Icon />}
                    variant="destructive"
                  />
                </div>
              ) : null,
            },
          }))}
        />
      ) : (
        <NotConfigured />
      )}
    </>
  )
}
