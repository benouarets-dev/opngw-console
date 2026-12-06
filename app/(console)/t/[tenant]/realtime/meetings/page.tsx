import { UsersRoundIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { RealtimeApp, RealtimeMeeting } from "@/lib/types"

import { setMeetingStatus } from "../app-actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("realtime.meetingsTitle") }
}

/** Meetings of a realtime app (opngw ADR-0156); the app is a URL parameter. */
export default async function RealtimeMeetingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string; app?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const [{ entry }, t, locale, apps] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    load<{ apps: RealtimeApp[] }>(`/tenants/${tenant}/realtime/apps?limit=200`),
  ])
  const app = apps.apps.find((a) => a.uid === query.app) ?? apps.apps[0]
  const meetings = app
    ? await load<{ data: RealtimeMeeting[]; total: number }>(
        `/tenants/${tenant}/realtime/kit/${app.uid}/meetings?offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
      )
    : { data: [], total: 0 }
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  return (
    <>
      <PageHeader
        title={t("realtime.meetingsTitle")}
        description={t("realtime.meetingsHint")}
      />
      {apps.apps.length > 1 && (
        <nav className="flex flex-wrap gap-2 text-sm">
          {apps.apps.map((a) => (
            <a
              key={a.uid}
              href={`/t/${tenant}/realtime/meetings?app=${a.uid}`}
              aria-current={a.uid === app?.uid ? "page" : undefined}
              className="rounded-md border px-2 py-1 aria-[current=page]:bg-muted"
            >
              {a.name}
            </a>
          ))}
        </nav>
      )}
      <ResourceList
        id="realtime-meetings"
        columns={[
          { id: "title", header: t("realtime.meeting") },
          { id: "status", header: t("realtime.status") },
          { id: "created", header: t("common.created") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={app ? t("realtime.emptyMeetings") : t("realtime.emptyApps")}
        emptyIcon={UsersRoundIcon}
        rows={meetings.data.map((m) => ({
          id: m.id,
          cells: {
            title: (
              <NameCell icon={UsersRoundIcon}>
                {m.title || <code className="font-mono text-xs">{m.id}</code>}
              </NameCell>
            ),
            status:
              m.status === "ACTIVE"
                ? t("realtime.active")
                : t("realtime.inactive"),
            created: date.format(new Date(m.created_at)),
            actions:
              writable && app ? (
                <ActionForm
                  action={setMeetingStatus.bind(
                    null,
                    tenant,
                    app.uid,
                    m.id,
                    m.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"
                  )}
                  submit={
                    m.status === "ACTIVE"
                      ? t("realtime.end")
                      : t("realtime.reopen")
                  }
                />
              ) : null,
          },
        }))}
        footer={<Pager page={page} total={meetings.total} />}
      />
    </>
  )
}
