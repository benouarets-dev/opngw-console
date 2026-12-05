import { HistoryIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { getLocale, getT } from "@/lib/i18n/server"
import { oneOf } from "@/lib/list"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { getTenant } from "@/lib/session"
import type { EmailDomain, EmailEvent } from "@/lib/types"

import {
  EVENT_TYPES,
  EventBadge,
  FilterToolbar,
  loadEmail,
  NotConfigured,
  pageQuery,
} from "../shared"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("email.eventsTitle") }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Delivery events of all messages (kept 30 days), newest first: queued, sent, deferred, failed,
 * delivered, bounced, complained, suppressed, unsubscribed (ADR-0108 §12).
 */
export default async function EmailEventsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    page?: string
    type?: string
    domain?: string
    recipient?: string
    message?: string
  }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const state = {
    type: oneOf(EVENT_TYPES, query.type),
    domain: query.domain?.trim() || undefined,
    recipient: query.recipient?.trim() || undefined,
    message:
      query.message && UUID.test(query.message) ? query.message : undefined,
  }
  const [, t, locale, events, domains] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    loadEmail<{ events: EmailEvent[]; total: number }>(
      `/tenants/${tenant}/email/events?${pageQuery(page, PAGE_SIZE, state)}`
    ),
    loadEmail<{ domains: EmailDomain[] }>(
      `/tenants/${tenant}/email/domains?limit=100`
    ),
  ])
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  return (
    <>
      <PageHeader
        title={t("email.eventsTitle")}
        description={t("email.eventsHint")}
      />
      {events ? (
        <ResourceList
          id="email-events"
          toolbar={
            <FilterToolbar
              state={state}
              search="recipient"
              placeholder={t("email.searchRecipient")}
              filters={[
                {
                  param: "type",
                  label: t("email.eventType"),
                  options: EVENT_TYPES.map((type) => ({
                    value: type,
                    label: t(`email.event.${type}`),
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
                ...(state.message
                  ? [
                      {
                        param: "message",
                        label: t("email.messageTitle"),
                        options: [
                          {
                            value: state.message,
                            label: state.message.slice(0, 8),
                          },
                        ],
                      },
                    ]
                  : []),
              ]}
            />
          }
          filtered={
            !!(state.type || state.domain || state.recipient || state.message)
          }
          columns={[
            { id: "time", header: t("email.time") },
            { id: "type", header: t("email.eventType") },
            { id: "recipient", header: t("email.recipient") },
            { id: "domain", header: t("email.domain") },
            { id: "message", header: t("email.messageTitle") },
          ]}
          empty={t("email.emptyEvents")}
          emptyIcon={HistoryIcon}
          rows={events.events.map((e) => ({
            id: e.id,
            cells: {
              time: (
                <span className="whitespace-nowrap">
                  {time.format(new Date(e.created_at))}
                </span>
              ),
              type: (
                <div className="flex flex-col gap-1">
                  <EventBadge type={e.type} />
                  {e.detail && (
                    <span className="max-w-sm text-xs text-muted-foreground">
                      {e.detail}
                    </span>
                  )}
                </div>
              ),
              recipient: e.recipient ? (
                <code className="font-mono text-xs">{e.recipient}</code>
              ) : (
                "–"
              ),
              domain: e.domain,
              message: (
                <Link
                  href={`/t/${tenant}/email/messages/${e.message_id}`}
                  className="font-mono text-xs underline-offset-4 hover:underline"
                >
                  {e.message_id.slice(0, 8)}
                </Link>
              ),
            },
          }))}
          footer={<Pager page={page} total={events.total} params={state} />}
        />
      ) : (
        <NotConfigured />
      )}
    </>
  )
}
