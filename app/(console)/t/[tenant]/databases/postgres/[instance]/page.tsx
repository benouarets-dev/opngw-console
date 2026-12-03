import { DownloadIcon } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { TextAreaField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { Pager } from "@/components/pager"
import { DetailLayout, Panel, StatusPill, SummaryRow } from "@/components/panel"
import { PostgresImport } from "@/components/postgres-import"
import { DangerZone } from "@/components/settings-list"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiError, control, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import { canDeploy, canWrite, getTenant } from "@/lib/session"
import type { PostgresInstance, PostgresJob } from "@/lib/types"

import {
  deletePostgres,
  restorePostgresInstance,
  restoreStandalone,
  revealPostgresUrl,
  setPostgresAllow,
  startExport,
} from "../../actions"
import { InstanceStatus } from "../../instance-status"

const TONE: Record<PostgresJob["status"], "success" | "warning" | "danger"> = {
  pending: "warning",
  running: "warning",
  succeeded: "success",
  failed: "danger",
}

/**
 * One managed PostgreSQL instance: its connection, exports and imports (ADR-0080) and its
 * backups with the point-in-time restore (ADR-0069/0070).
 */
export default async function PostgresPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; instance: string }>
  searchParams: Promise<{ page?: string; download?: string }>
}) {
  const [{ tenant, instance: raw }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const id = decodeURIComponent(raw)
  const path = `/tenants/${tenant}/postgres/${encodeURIComponent(id)}`
  const { entry } = await getTenant(tenant)
  let instance: PostgresInstance
  try {
    instance = await control<PostgresInstance>(path)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const page = pageOf(query.page)
  const [t, locale, jobs] = await Promise.all([
    getT(),
    getLocale(),
    load<{ jobs: PostgresJob[]; total: number }>(
      `${path}/jobs?offset=${(page - 1) * PAGE_SIZE}&limit=${PAGE_SIZE}`
    ),
  ])
  const deploy = canDeploy(entry)
  const writable = canWrite(entry)
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  })
  const size = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const base = `/t/${tenant}/databases/postgres/${encodeURIComponent(id)}`
  const busy = jobs.jobs.some(
    (j) => j.status === "pending" || j.status === "running"
  )
  const app = instance.application
  const endpoint = instance.endpoint
  const environment = instance.environment ?? ""

  return (
    <>
      {/* While an export or import runs the page follows it without JavaScript. */}
      {busy && <meta httpEquiv="refresh" content="5" />}
      <PageHeader
        title={instance.resource}
        description={
          app
            ? t("postgres.hintApp", {
                version: instance.version,
                application: app.name,
                environment,
              })
            : t("postgres.hintStandalone", { version: instance.version })
        }
        badge={
          <InstanceStatus
            instance={instance}
            labels={{
              notDeployed: t("databases.notDeployed"),
              running: t("databases.running"),
              unknown: t("databases.unknown"),
            }}
          />
        }
      >
        {deploy && instance.deployed && !busy && (
          <>
            <PostgresImport
              action={`${base}/import`}
              resource={instance.resource}
            />
            <ActionForm
              action={startExport.bind(null, tenant, id)}
              submit={t("postgres.export")}
              success={t("postgres.exportStarted")}
            />
          </>
        )}
      </PageHeader>
      {query.download === "failed" && (
        <Alert variant="destructive">
          <AlertDescription>{t("postgres.downloadFailed")}</AlertDescription>
        </Alert>
      )}
      {!instance.deployed && (
        <Alert variant="info">
          <AlertDescription>{t("postgres.notDeployedHint")}</AlertDescription>
        </Alert>
      )}
      <DetailLayout
        rail={
          <>
            <Panel title={t("apps.configuration")}>
              {app && (
                <SummaryRow label={t("databases.usedBy")}>
                  <Link
                    href={`/t/${tenant}/applications/${app.id}`}
                    className="hover:underline"
                  >
                    {app.name}
                  </Link>{" "}
                  <span className="text-muted-foreground">
                    · {instance.environment}
                  </span>
                </SummaryRow>
              )}
              <SummaryRow label={t("databases.version")}>
                PostgreSQL {instance.version}
              </SummaryRow>
              <SummaryRow label={t("postgres.grants")}>
                {instance.grants === "explicit"
                  ? t("postgres.grantsExplicit")
                  : t("postgres.grantsDefault")}
              </SummaryRow>
              <SummaryRow label="ID">
                <code className="text-xs">{instance.id}</code>
              </SummaryRow>
            </Panel>
            <Panel title={t("postgres.backups")}>
              <SummaryRow label={t("databases.latestBackup")}>
                {instance.backups.latest_base_backup_at
                  ? date.format(
                      new Date(instance.backups.latest_base_backup_at)
                    )
                  : "–"}
              </SummaryRow>
              <SummaryRow label={t("postgres.restorableFrom")}>
                {instance.backups.oldest_restorable_at
                  ? date.format(new Date(instance.backups.oldest_restorable_at))
                  : "–"}
              </SummaryRow>
              <div className="flex flex-col items-start gap-3 border-t p-4 text-sm">
                <p className="text-muted-foreground">
                  {t("postgres.restoreHint")}
                </p>
                {deploy && (
                  <CreateDialog
                    compact
                    trigger={t("databases.restore")}
                    title={t("databases.restore")}
                    description={t("apps.postgresRestoreConfirm")}
                    action={
                      app
                        ? restorePostgresInstance.bind(
                            null,
                            tenant,
                            app.id,
                            environment,
                            instance.resource
                          )
                        : restoreStandalone.bind(null, tenant, id)
                    }
                    submit={t("databases.restore")}
                  >
                    <TextField
                      name="at"
                      type="datetime-local"
                      label={t("databases.restoreAt")}
                      required
                    />
                  </CreateDialog>
                )}
              </div>
            </Panel>
          </>
        }
      >
        <Panel title={t("postgres.connection")}>
          <SummaryRow label={t("postgres.host")}>
            {endpoint ? (
              endpoint.host ? (
                <code className="text-xs">
                  {endpoint.host}:{endpoint.port}
                </code>
              ) : (
                <span className="text-muted-foreground">
                  {t("postgres.noDomain")}
                </span>
              )
            ) : (
              <code className="text-xs">{instance.resource}:5432</code>
            )}
          </SummaryRow>
          <SummaryRow label={t("postgres.database")}>
            <code className="text-xs">{instance.database}</code>
          </SummaryRow>
          <SummaryRow label={t("postgres.appUser")}>
            <code className="text-xs">{instance.user}</code>
          </SummaryRow>
          <SummaryRow label={t("postgres.ownerUser")}>
            <code className="text-xs">{instance.owner_user}</code>
          </SummaryRow>
          {app && (
            <p className="border-t px-4 py-3 text-sm text-muted-foreground">
              {t("postgres.connectionHint", { name: instance.resource })}
            </p>
          )}
          {endpoint && (
            <div className="flex flex-col gap-3 border-t p-4 text-sm">
              <p className="text-muted-foreground">
                {t("postgres.standaloneHint")}
              </p>
              {deploy && endpoint.host && (
                <div className="flex flex-wrap gap-2">
                  <ActionForm
                    action={revealPostgresUrl.bind(null, tenant, id, "app")}
                    submit={t("postgres.revealApp")}
                    variant="outline"
                    size="sm"
                  />
                  <ActionForm
                    action={revealPostgresUrl.bind(null, tenant, id, "owner")}
                    submit={t("postgres.revealOwner")}
                    variant="outline"
                    size="sm"
                  />
                </div>
              )}
            </div>
          )}
        </Panel>
        {endpoint && (
          <Panel title={t("postgres.allow")}>
            <div className="flex flex-col gap-3 p-4 text-sm">
              <p className="text-muted-foreground">
                {endpoint.allow.length > 0
                  ? endpoint.allow.join(", ")
                  : t("postgres.allowAny")}
              </p>
              {writable && (
                <ActionForm
                  action={setPostgresAllow.bind(null, tenant, id)}
                  submit={t("common.save")}
                  variant="outline"
                >
                  <TextAreaField
                    name="allow"
                    label={t("postgres.allowLabel")}
                    hint={t("postgres.allowHint")}
                    defaultValue={endpoint.allow.join("\n")}
                    className="font-mono text-xs"
                  />
                </ActionForm>
              )}
            </div>
          </Panel>
        )}
        <Panel title={t("postgres.jobs")}>
          <DataTable
            bare
            columns={[
              t("postgres.job"),
              t("databases.status"),
              t("postgres.file"),
              t("postgres.requested"),
              "",
            ]}
            empty={t("postgres.noJobs")}
            rows={jobs.jobs.map((job) => [
              <span key="k" className="font-medium">
                {job.kind === "export"
                  ? t("postgres.kindExport")
                  : t("postgres.kindImport")}
                <span className="ml-1.5 text-xs text-muted-foreground">
                  {job.format === "sql" ? "SQL" : "custom"}
                </span>
              </span>,
              <span key="s" className="flex flex-col items-start gap-1">
                <StatusPill tone={TONE[job.status]}>
                  {t(`postgres.status.${job.status}`)}
                </StatusPill>
                {job.message && (
                  <span
                    className={
                      job.status === "failed"
                        ? "text-xs text-destructive"
                        : "text-xs text-muted-foreground"
                    }
                  >
                    {job.message}
                  </span>
                )}
              </span>,
              <span key="f" className="flex flex-col">
                <span className="truncate">{job.file_name ?? "–"}</span>
                {job.bytes !== null && (
                  <span className="text-xs text-muted-foreground">
                    {size.format(job.bytes / 1024 / 1024)} MiB
                  </span>
                )}
              </span>,
              <span key="r" className="flex flex-col">
                <span>{date.format(new Date(job.created_at))}</span>
                {job.requested_by && (
                  <span className="text-xs text-muted-foreground">
                    {job.requested_by}
                  </span>
                )}
              </span>,
              <div key="x" className="flex justify-end">
                {deploy && job.downloadable && (
                  <Button
                    size="sm"
                    variant="outline"
                    nativeButton={false}
                    render={
                      <a
                        href={`${base}/download/${job.id}`}
                        title={
                          job.expires_at
                            ? t("postgres.expires", {
                                date: date.format(new Date(job.expires_at)),
                              })
                            : undefined
                        }
                      />
                    }
                  >
                    <DownloadIcon />
                    {t("postgres.download")}
                  </Button>
                )}
              </div>,
            ])}
          />
        </Panel>
        <Pager page={page} total={jobs.total} />
        {endpoint && writable && (
          <DangerZone
            rows={[
              {
                title: t("postgres.delete"),
                description: t("postgres.deleteHint"),
                action: (
                  <CreateDialog
                    compact
                    trigger={t("postgres.delete")}
                    title={t("postgres.delete")}
                    description={t("postgres.deleteHint")}
                    action={deletePostgres.bind(null, tenant, id)}
                    submit={t("postgres.delete")}
                  >
                    <TextField
                      name="confirm"
                      label={t("postgres.importConfirm", {
                        name: instance.resource,
                      })}
                      required
                      autoComplete="off"
                    />
                  </CreateDialog>
                ),
              },
            ]}
          />
        )}
      </DetailLayout>
    </>
  )
}
