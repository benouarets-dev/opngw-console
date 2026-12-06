import { RadioIcon } from "lucide-react"
import type { Metadata } from "next"

import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { PageHeader } from "@/components/opngw/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import type { RealtimeApp, RealtimeSession } from "@/lib/types"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("realtime.sessionsTitle") }
}

/** Open SFU sessions of the tenant's apps (opngw ADR-0155), as the media nodes report them. */
export default async function RealtimeSessionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const [t, locale, sessions, apps] = await Promise.all([
    getT(),
    getLocale(),
    load<{ sessions: RealtimeSession[]; total: number }>(
      `/tenants/${tenant}/realtime/sessions?offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
    ),
    load<{ apps: RealtimeApp[] }>(`/tenants/${tenant}/realtime/apps?limit=200`),
  ])
  const names = new Map(apps.apps.map((a) => [a.uid, a.name]))
  const time = new Intl.DateTimeFormat(locale, {
    timeStyle: "medium",
    dateStyle: "short",
  })
  return (
    <>
      <PageHeader
        title={t("realtime.sessionsTitle")}
        description={t("realtime.sessionsHint")}
      />
      <ResourceList
        id="realtime-sessions"
        columns={[
          { id: "id", header: t("realtime.session") },
          { id: "app", header: t("realtime.app") },
          { id: "tracks", header: t("realtime.tracks") },
          { id: "node", header: t("realtime.node") },
          { id: "created", header: t("common.created") },
        ]}
        empty={t("realtime.emptySessions")}
        emptyIcon={RadioIcon}
        rows={sessions.sessions.map((s) => ({
          id: s.id,
          cells: {
            id: (
              <NameCell icon={RadioIcon}>
                <code className="font-mono text-xs">{s.id}</code>
              </NameCell>
            ),
            app: names.get(s.app) ?? (
              <code className="font-mono text-xs">{s.app}</code>
            ),
            tracks: (
              <span className="text-sm">
                {s.tracks
                  .map((tr) => `${tr.trackName} (${tr.location})`)
                  .join(", ") || "–"}
              </span>
            ),
            node: s.node,
            created: s.created ? time.format(new Date(s.created)) : "–",
          },
        }))}
        footer={<Pager page={page} total={sessions.total} />}
      />
    </>
  )
}
