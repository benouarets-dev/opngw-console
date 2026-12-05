import { HistoryIcon, MailXIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { Pager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { formatBytes } from "@/lib/bytes"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { getTenant } from "@/lib/session"
import type { EmailEvent, EmailMessage } from "@/lib/types"

import {
  EventBadge,
  loadEmail,
  MESSAGE_TONE,
  NotConfigured,
  pageQuery,
} from "../../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.messageTitle") }
}

async function orNotFound<T>(load: Promise<T>): Promise<T> {
  try {
    return await load
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.status === 400)
    )
      notFound()
    throw error
  }
}

/** One sent message (never its content) and its delivery events, newest first (ADR-0108 §12). */
export default async function EmailMessagePage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; id: string }>
  searchParams: Promise<{ page?: string; suppressed?: string }>
}) {
  const [{ tenant, id }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const path = `/tenants/${tenant}/email/messages/${encodeURIComponent(id)}`
  const [, t, locale, message, events, applications] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    orNotFound(loadEmail<EmailMessage>(path)),
    orNotFound(
      loadEmail<{ events: EmailEvent[]; total: number }>(
        `${path}/events?${pageQuery(page, PAGE_SIZE, {})}`
      )
    ),
    load<{ applications: { id: string; name: string }[] }>(
      `/tenants/${tenant}/applications?limit=200`
    ).catch(() => null),
  ])
  if (!message || !events) {
    return (
      <>
        <PageHeader title={t("email.messageTitle")} />
        <NotConfigured />
      </>
    )
  }
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })
  const when = (at: string | null) => (at ? date.format(new Date(at)) : "–")
  // Recipients the send dropped as suppressed (the test message form passes them on).
  const suppressed = (query.suppressed ?? "").split(",").filter(Boolean)
  const application = message.application_id
    ? (applications?.applications.find((a) => a.id === message.application_id)
        ?.name ?? message.application_id)
    : null
  const mono = (value: string) => (
    <code className="font-mono text-xs break-all">{value}</code>
  )
  return (
    <>
      <PageHeader
        title={t("email.messageTitle")}
        description={<code className="font-mono text-xs">{message.id}</code>}
        badge={
          <StatusBadge tone={MESSAGE_TONE[message.status]}>
            {t(`email.message.${message.status}`)}
          </StatusBadge>
        }
      />
      {suppressed.length > 0 && (
        <Alert>
          <MailXIcon />
          <AlertTitle>{t("email.test.suppressed")}</AlertTitle>
          <AlertDescription>
            {t("email.test.suppressedHint", {
              recipients: suppressed.join(", "),
            })}
          </AlertDescription>
        </Alert>
      )}
      <DetailList
        columns={3}
        items={[
          { label: t("email.from"), value: mono(message.from) },
          { label: t("email.to"), value: mono(message.recipients.join(", ")) },
          { label: t("email.size"), value: formatBytes(locale, message.size) },
          {
            label: t("email.source"),
            value: [
              t(`email.source.${message.source}`),
              application,
              message.environment,
              message.binding,
            ]
              .filter(Boolean)
              .join(" · "),
          },
          { label: t("email.attempts"), value: String(message.attempts) },
          { label: t("common.created"), value: when(message.created_at) },
          { label: t("email.sentAt"), value: when(message.sent_at) },
          ...(message.next_attempt_at
            ? [
                {
                  label: t("email.nextAttempt"),
                  value: when(message.next_attempt_at),
                },
              ]
            : []),
          ...(message.idempotency_key
            ? [
                {
                  label: t("email.idempotencyKey"),
                  value: mono(message.idempotency_key),
                },
              ]
            : []),
          ...(message.last_error
            ? [{ label: t("email.lastError"), value: message.last_error }]
            : []),
        ]}
      />
      <SectionCard
        title={t("email.eventsTitle")}
        description={t("email.messageEventsHint")}
        href={`/t/${tenant}/email/events?message=${message.id}`}
        hrefLabel={t("email.eventsTitle")}
        linkAs={Link}
      >
        {events.events.length === 0 ? (
          <EmptyState icon={HistoryIcon} title={t("email.emptyEvents")} />
        ) : (
          <ol className="relative flex flex-col gap-5 border-l pl-6">
            {events.events.map((e) => (
              <li key={e.id} className="relative flex flex-col gap-1">
                <span
                  aria-hidden
                  className="absolute top-1.5 -left-[1.8rem] size-2.5 rounded-full border-2 border-background bg-muted-foreground"
                />
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <EventBadge type={e.type} />
                  <span className="text-muted-foreground">
                    {date.format(new Date(e.created_at))}
                  </span>
                  {e.recipient && mono(e.recipient)}
                </div>
                {e.detail && (
                  <p className="text-xs text-muted-foreground">{e.detail}</p>
                )}
              </li>
            ))}
          </ol>
        )}
        {events.total > PAGE_SIZE && (
          <div className="mt-4">
            <Pager page={page} total={events.total} />
          </div>
        )}
      </SectionCard>
    </>
  )
}
