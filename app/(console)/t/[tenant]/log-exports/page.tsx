import { SendIcon } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { NewButton } from "@/components/page/new-button"
import { DataTable } from "@/components/page/data-table"
import { NameCell } from "@/components/page/name-cell"
import { PageHeader } from "@/components/page/page-header"
import { RowActions } from "@/components/page/row-actions"
import { StatusBadge } from "@/components/page/status-badge"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { LogExport } from "@/lib/types"

import { deleteLogExport, setLogExportEnabled } from "../actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("exports.title") }
}

/**
 * Destinations that receive the tenant's logs (ADR-0040): webhooks, syslog and OpenTelemetry
 * collectors, with their delivery status. Tenant admins only: logs leave the installation.
 */
export default async function LogExportsPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const { entry } = await getTenant(tenant)
  if (entry.role !== "admin") notFound()
  const [t, locale, exports] = await Promise.all([
    getT(),
    getLocale(),
    load<LogExport[]>(`/tenants/${tenant}/log-exports`),
  ])
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const newExport = (
    <NewButton href={`/t/${tenant}/log-exports/new`}>
      {t("exports.new")}
    </NewButton>
  )
  return (
    <>
      <PageHeader title={t("exports.title")} description={t("exports.hint")}>
        {newExport}
      </PageHeader>
      <DataTable
        id="log-exports"
        columns={[
          { id: "name", header: t("common.name"), sortable: true },
          { id: "kind", header: t("exports.kind"), sortable: true },
          { id: "streams", header: t("exports.streams") },
          { id: "status", header: t("exports.status") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={t("exports.empty")}
        emptyIcon={SendIcon}
        emptyAction={newExport}
        rows={exports.map((e) => ({
          id: e.id,
          sortValues: { name: e.name },
          cells: {
            name: (
              <NameCell
                icon={SendIcon}
                description={
                  <code className="font-mono text-xs">{e.endpoint}</code>
                }
              >
                {e.name}
              </NameCell>
            ),
            kind: t(`exports.kind.${e.kind}`),
            streams: (
              <span className="flex flex-wrap gap-1">
                {e.streams.map((s) => (
                  <Badge key={s} variant="outline">
                    {t(`exports.stream.${s}`)}
                  </Badge>
                ))}
              </span>
            ),
            status: (
              <span className="flex flex-col items-start gap-1 text-xs">
                {!e.enabled ? (
                  <StatusBadge tone="neutral">
                    {t("exports.paused")}
                  </StatusBadge>
                ) : e.last_error ? (
                  <StatusBadge tone="danger">
                    {t("exports.failing")}
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="success">
                    {t("exports.active")}
                  </StatusBadge>
                )}
                {e.last_error && (
                  <span
                    className="max-w-64 truncate text-destructive"
                    title={e.last_error}
                  >
                    {e.last_error}
                  </span>
                )}
                <span className="text-muted-foreground">
                  {e.last_success_at
                    ? t("exports.lastSuccess", {
                        at: date.format(new Date(e.last_success_at)),
                      })
                    : t("exports.nothingSent")}
                </span>
              </span>
            ),
            actions: (
              <RowActions
                label={e.name}
                actions={[
                  {
                    label: e.enabled ? t("exports.pause") : t("exports.resume"),
                    action: setLogExportEnabled.bind(
                      null,
                      tenant,
                      e.id,
                      !e.enabled
                    ),
                  },
                  {
                    label: t("common.delete"),
                    action: deleteLogExport.bind(null, tenant, e.id),
                    confirm: t("exports.deleteConfirm"),
                    destructive: true,
                  },
                ]}
              />
            ),
          },
        }))}
      />
    </>
  )
}
