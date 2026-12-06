import { AppWindowIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/app/action-form"
import { CopyButton } from "@/components/app/copy-button"
import { NameCell } from "@/components/app/name-cell"
import { NewButton } from "@/components/app/new-button"
import { Pager } from "@/components/app/pager"
import { ResourceList } from "@/components/app/resource-list"
import { SectionCard } from "@/components/app/section-card"
import { PageHeader } from "@/components/opngw/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { RealtimeApp } from "@/lib/types"

import { deleteRealtimeApp } from "../app-actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("realtime.appsTitle") }
}

/** Realtime apps (opngw ADR-0155): the SFU API's apps, like Cloudflare Realtime's. */
export default async function RealtimeAppsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const page = pageOf(query.page)
  const [{ entry }, t, locale, apps] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    load<{ apps: RealtimeApp[]; total: number }>(
      `/tenants/${tenant}/realtime/apps?offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
    ),
  ])
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const add = writable && (
    <NewButton href={`/t/${tenant}/realtime/apps/new`}>
      {t("realtime.newApp")}
    </NewButton>
  )
  const example = `curl -X POST <api>/realtime/v1/apps/<app id>/sessions/new \\
  -H "Authorization: Bearer <app secret>"`
  return (
    <>
      <PageHeader
        title={t("realtime.appsTitle")}
        description={t("realtime.appsHint")}
      >
        {add}
      </PageHeader>
      <ResourceList
        id="realtime-apps"
        columns={[
          { id: "name", header: t("common.name") },
          { id: "uid", header: t("realtime.appId") },
          { id: "meetings", header: "" },
          { id: "created", header: t("common.created") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("realtime.emptyApps")}
        emptyIcon={AppWindowIcon}
        emptyAction={add}
        rows={apps.apps.map((a) => ({
          id: a.uid,
          cells: {
            name: <NameCell icon={AppWindowIcon}>{a.name}</NameCell>,
            uid: (
              <span className="flex items-center gap-1">
                <code className="font-mono text-xs">{a.uid}</code>
                <CopyButton value={a.uid} />
              </span>
            ),
            meetings: (
              <a
                className="text-sm underline-offset-4 hover:underline"
                href={`/t/${tenant}/realtime/meetings?app=${a.uid}`}
              >
                {t("realtime.meetingsLink")}
              </a>
            ),
            created: date.format(new Date(a.created)),
            actions: writable ? (
              <ActionForm
                action={deleteRealtimeApp.bind(null, tenant, a.uid)}
                submit={t("realtime.deleteApp")}
                confirm={t("realtime.deleteAppConfirm")}
                icon={<Trash2Icon />}
                variant="destructive"
              />
            ) : null,
          },
        }))}
        footer={<Pager page={page} total={apps.total} />}
      />
      <SectionCard
        title={t("realtime.sfuApi")}
        description={t("realtime.sfuApiHint")}
      >
        <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
          {example}
        </pre>
      </SectionCard>
    </>
  )
}
