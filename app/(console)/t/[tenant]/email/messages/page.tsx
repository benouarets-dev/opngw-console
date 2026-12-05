import { MailIcon } from "lucide-react"
import type { Metadata } from "next"

import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { formatBytes } from "@/lib/bytes"
import { getLocale, getT } from "@/lib/i18n/server"
import { oneOf } from "@/lib/list"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { EmailDomain, EmailMessage } from "@/lib/types"

import {
  FilterToolbar,
  loadEmail,
  MESSAGE_STATUSES,
  MESSAGE_TONE,
  NotConfigured,
  pageQuery,
} from "../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.messagesTitle") }
}

/**
 * The log of sent messages (kept 30 days; never content), filtered by status, sending domain
 * and recipient in the URL (opngw ADR-0108).
 */
export default async function EmailMessagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    page?: string
    status?: string
    domain?: string
    recipient?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const state = {
    status: oneOf(MESSAGE_STATUSES, query.status),
    domain: query.domain?.trim() || undefined,
    recipient: query.recipient?.trim() || undefined,
  }
  const [{ entry }, t, locale, messages, domains] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<{ messages: EmailMessage[]; total: number }>(
      `/tenants/${tenant}/email/messages?${pageQuery(page, PAGE_SIZE, state)}`
    ),
    loadEmail<{ domains: EmailDomain[] }>(
      `/tenants/${tenant}/email/domains?limit=100`
    ),
  ])
  const writable = canWrite(entry)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const send = writable && messages && (
    <NewButton href={`/t/${tenant}/email/messages/new`}>
      {t("email.test.title")}
    </NewButton>
  )
  return (
    <>
      <PageHeader
        title={t("email.messagesTitle")}
        description={t("email.messagesHint")}
      >
        {send}
      </PageHeader>
      {messages ? (
        <ResourceList
          id="email-messages"
          toolbar={
            <FilterToolbar
              state={state}
              search="recipient"
              placeholder={t("email.searchRecipient")}
              filters={[
                {
                  param: "status",
                  label: t("common.status"),
                  options: MESSAGE_STATUSES.map((s) => ({
                    value: s,
                    label: t(`email.message.${s}`),
                  })),
                },
                {
                  param: "domain",
                  label: t("email.domain"),
                  options: (domains?.domains ?? []).map((d) => ({
                    value: d.domain,
                    label: d.domain,
                  })),
                },
              ]}
            />
          }
          filtered={!!(state.status || state.domain || state.recipient)}
          columns={[
            { id: "time", header: t("email.time") },
            { id: "from", header: t("email.from") },
            { id: "to", header: t("email.to") },
            { id: "status", header: t("common.status") },
            { id: "source", header: t("email.source") },
            { id: "size", header: t("email.size"), align: "right" },
          ]}
          empty={t("email.emptyMessages")}
          emptyDescription={t("email.emptyMessagesHint")}
          emptyIcon={MailIcon}
          emptyAction={send}
          rows={messages.messages.map((m) => ({
            id: m.id,
            cells: {
              time: (
                <NameCell
                  icon={MailIcon}
                  href={`/t/${tenant}/email/messages/${m.id}`}
                >
                  <span className="whitespace-nowrap">
                    {time.format(new Date(m.created_at))}
                  </span>
                </NameCell>
              ),
              from: <code className="font-mono text-xs">{m.from}</code>,
              to: (
                <code className="font-mono text-xs break-all">
                  {m.recipients.slice(0, 3).join(", ")}
                  {m.recipients.length > 3
                    ? ` +${m.recipients.length - 3}`
                    : ""}
                </code>
              ),
              status: (
                <div className="flex flex-col gap-1">
                  <StatusBadge tone={MESSAGE_TONE[m.status]}>
                    {t(`email.message.${m.status}`)}
                  </StatusBadge>
                  {m.last_error && (
                    <span className="max-w-sm text-xs text-muted-foreground">
                      {m.last_error}
                    </span>
                  )}
                </div>
              ),
              source: t(`email.source.${m.source}`),
              size: formatBytes(locale, m.size),
            },
          }))}
          footer={<Pager page={page} total={messages.total} params={state} />}
        />
      ) : (
        <NotConfigured />
      )}
    </>
  )
}
