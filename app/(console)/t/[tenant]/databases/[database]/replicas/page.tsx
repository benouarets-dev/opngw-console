import { ServerIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { SelectField, TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { ApiError, control, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canWrite, getTenant } from "@/lib/session"
import type { DatabaseReplica, HostedDatabase } from "@/lib/types"

import { DatabaseTabs } from "../tabs"
import { setReadReplication } from "./actions"

/**
 * Read replication of a SQLite database (opngw ADR-0125 addendum): mode and replica regions, and
 * every database node holding a copy with its region and lag, paged by `?page=`.
 */
export default async function DatabaseReplicasPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; database: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant, database: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  const path = `/tenants/${tenant}/databases/${id}`
  let database: HostedDatabase
  try {
    database = await control<HostedDatabase>(path)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const page = pageOf(query.page)
  const [t, locale, replicas] = await Promise.all([
    getT(),
    getLocale(),
    load<{ replicas: DatabaseReplica[]; total: number }>(
      `${path}/replicas?offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
    ),
  ])
  const writable = canWrite(entry)
  const replication = database.read_replication ?? {
    mode: "disabled",
    regions: [],
  }
  const number = new Intl.NumberFormat(locale)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })
  const lag = (r: DatabaseReplica) => {
    if (r.role === "primary") return "—"
    if (!r.status) return t("databases.replicaNoAnswer")
    if (r.status.error) return r.status.error
    const parts = []
    if (r.status.lag_commits !== undefined)
      parts.push(
        t("databases.replicaCommits", {
          count: number.format(r.status.lag_commits),
        })
      )
    if (r.status.lag_ms !== undefined)
      parts.push(`${number.format(r.status.lag_ms)} ms`)
    return parts.join(" · ") || "—"
  }
  return (
    <>
      <PageHeader
        title={database.name}
        description={t("databases.replicasHint")}
      />
      <DatabaseTabs tenant={tenant} database={id} value="replicas" />
      <ActionForm
        action={setReadReplication.bind(null, tenant, id)}
        title={t("databases.readReplication")}
        description={t("databases.readReplicationHint")}
        submit={t("common.save")}
        hideSubmit={!writable}
      >
        <div className="grid gap-4 md:grid-cols-3">
          <SelectField
            name="mode"
            label={t("databases.replicationMode")}
            disabled={!writable}
            defaultValue={replication.mode}
            options={[
              { value: "disabled", label: t("databases.replicationDisabled") },
              { value: "auto", label: t("databases.replicationAuto") },
            ]}
          />
          <TextField
            name="regions"
            label={t("databases.replicaRegions")}
            description={t("databases.replicaRegionsHint")}
            disabled={!writable}
            defaultValue={replication.regions.join(", ")}
            placeholder="eu-central, us-east"
          />
          <TextField
            name="primary_region_view"
            label={t("databases.primaryRegion")}
            description={t("databases.primaryRegionFixed")}
            disabled
            defaultValue={
              replication.primary_region ?? t("databases.anyRegion")
            }
          />
          {replication.primary_region && (
            <input
              type="hidden"
              name="primary_region"
              value={replication.primary_region}
            />
          )}
        </div>
      </ActionForm>
      <DataTable
        id="database-replicas"
        columns={[
          { id: "node", header: t("databases.replicaNode") },
          { id: "region", header: t("databases.replicaRegion") },
          { id: "role", header: t("databases.replicaRole") },
          { id: "lag", header: t("databases.replicaLag") },
          { id: "pulled", header: t("databases.replicaPulled") },
        ]}
        empty={t("databases.noReplicas")}
        emptyIcon={ServerIcon}
        rows={replicas.replicas.map((r) => ({
          id: r.node_id,
          cells: {
            node: <NameCell icon={ServerIcon}>{r.node}</NameCell>,
            region: r.region ?? "—",
            role: (
              <StatusBadge tone={r.role === "primary" ? "info" : "neutral"}>
                {t(
                  r.role === "primary"
                    ? "databases.replicaPrimary"
                    : "databases.replicaReplica"
                )}
              </StatusBadge>
            ),
            lag: (
              <span
                className={
                  r.status?.error || (r.role === "replica" && !r.status)
                    ? "text-destructive"
                    : undefined
                }
              >
                {lag(r)}
              </span>
            ),
            pulled: r.status?.last_pull_at
              ? date.format(new Date(r.status.last_pull_at))
              : "—",
          },
        }))}
        footer={<Pager page={page} total={replicas.total} />}
      />
    </>
  )
}
