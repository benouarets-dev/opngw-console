import {
  ActivityIcon,
  AlertCircleIcon,
  DownloadIcon,
  GitBranchIcon,
  HistoryIcon,
  InfoIcon,
  LayersIcon,
  ListTreeIcon,
  ShieldCheckIcon,
  TableIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { PostgresImport } from "@/components/data/postgres-import"
import { ActionForm } from "@/components/app/action-form"
import { Code as CodeBlock } from "@/components/app/code"
import { CopyValue } from "@/components/app/copy-button"
import { CreateDialog } from "@/components/app/create-dialog"
import { DangerZone } from "@/components/opngw/danger-zone"
import { DataTable } from "@/components/app/data-table"
import { DetailList } from "@/components/opngw/detail-list"
import { TextField } from "@/components/page/fields"
import { DetailLayout } from "@/components/page/layouts"
import { NameCell } from "@/components/app/name-cell"
import { PageHeader } from "@/components/opngw/page-header"
import { Pager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { StatusBadge } from "@/components/opngw/status-badge"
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
  startExport,
} from "../../actions"
import { InstanceStatus } from "../../instance-status"

const TONE: Record<PostgresJob["status"], "success" | "warning" | "danger"> = {
  pending: "warning",
  running: "warning",
  succeeded: "success",
  failed: "danger",
}

const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="font-mono text-xs">{children}</code>
)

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
  const standalone = instance.kind === "standalone"
  const bound = instance.bindings.length > 0
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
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
        {instance.deployed && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`${base}/editor`} />}
          >
            <TableIcon data-icon="inline-start" />
            {t("editor.open")}
          </Button>
        )}
        {instance.deployed && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`${base}/schema`} />}
          >
            <ListTreeIcon data-icon="inline-start" />
            {t("schema.title")}
          </Button>
        )}
        {app && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`${base}/branches`} />}
          >
            <GitBranchIcon data-icon="inline-start" />
            {t("dbBranches.title")}
          </Button>
        )}
        {instance.deployed && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`${base}/advisors`} />}
          >
            <ShieldCheckIcon data-icon="inline-start" />
            {t("advisors.insights")}
          </Button>
        )}
        {app && instance.deployed && (
          <Button
            variant="outline"
            nativeButton={false}
            render={
              <Link
                href={`/t/${tenant}/applications/${app.id}/changes?${new URLSearchParams(
                  { env: environment, resource: instance.resource }
                )}`}
              />
            }
          >
            <ActivityIcon data-icon="inline-start" />
            {t("appChanges.title")}
          </Button>
        )}
        {deploy && instance.deployed && !busy && (
          <>
            <PostgresImport
              action={`${base}/import`}
              resource={instance.resource}
            />
            <ActionForm
              action={startExport.bind(null, tenant, id)}
              submit={
                <>
                  <DownloadIcon data-icon="inline-start" />
                  {t("postgres.export")}
                </>
              }
              success={t("postgres.exportStarted")}
            />
          </>
        )}
      </PageHeader>
      {query.download === "failed" && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertDescription>{t("postgres.downloadFailed")}</AlertDescription>
        </Alert>
      )}
      {!instance.deployed && (
        <Alert>
          <InfoIcon />
          <AlertDescription>{t("postgres.notDeployedHint")}</AlertDescription>
        </Alert>
      )}
      <DetailLayout
        rail={
          <>
            <DetailList
              title={t("apps.configuration")}
              rows
              items={[
                ...(app
                  ? [
                      {
                        label: t("databases.usedBy"),
                        value: (
                          <>
                            <Link
                              href={`/t/${tenant}/applications/${app.id}`}
                              className="underline-offset-4 hover:underline"
                            >
                              {app.name}
                            </Link>{" "}
                            <span className="font-normal text-muted-foreground">
                              · {instance.environment}
                            </span>
                          </>
                        ),
                      },
                    ]
                  : []),
                {
                  label: t("databases.version"),
                  value: `PostgreSQL ${instance.version}`,
                },
                {
                  label: t("postgres.grants"),
                  value:
                    instance.grants === "explicit"
                      ? t("postgres.grantsExplicit")
                      : t("postgres.grantsDefault"),
                },
                ...(instance.created_at
                  ? [
                      {
                        label: t("databases.created"),
                        value: day.format(new Date(instance.created_at)),
                      },
                    ]
                  : []),
                { label: "ID", value: <CopyValue value={instance.id} /> },
              ]}
            />
            <SectionCard
              title={t("postgres.backups")}
              description={t("postgres.restoreHint")}
            >
              <div className="flex flex-col gap-4">
                <dl className="flex flex-col divide-y">
                  {[
                    [
                      t("databases.latestBackup"),
                      instance.backups.latest_base_backup_at,
                    ],
                    [
                      t("postgres.restorableFrom"),
                      instance.backups.oldest_restorable_at,
                    ],
                  ].map(([label, at]) => (
                    <div
                      key={label}
                      className="flex justify-between gap-4 py-2 first:pt-0"
                    >
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="text-right font-medium">
                        {at ? date.format(new Date(at)) : "–"}
                      </dd>
                    </div>
                  ))}
                </dl>
                {deploy && (
                  <CreateDialog
                    variant="outline"
                    size="sm"
                    icon={<HistoryIcon data-icon="inline-start" />}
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
            </SectionCard>
          </>
        }
      >
        <SectionCard
          title={t("postgres.connection")}
          description={
            app
              ? t("postgres.connectionHint", { name: instance.resource })
              : t("postgres.standaloneHint")
          }
        >
          <div className="flex flex-col gap-4">
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ...(app
                  ? [
                      [
                        t("postgres.host"),
                        <Code key="h">{instance.resource}:5432</Code>,
                      ],
                    ]
                  : []),
                [
                  t("postgres.database"),
                  <CopyValue key="d" value={instance.database} />,
                ],
                [
                  t("postgres.appUser"),
                  <CopyValue key="u" value={instance.user} />,
                ],
                [
                  t("postgres.ownerUser"),
                  <CopyValue key="o" value={instance.owner_user} />,
                ],
              ].map(([label, value], i) => (
                <div key={i} className="flex min-w-0 flex-col gap-1">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            {standalone && (
              <CodeBlock
                language="yaml"
                title="opngw.yaml"
                value={`resources:\n  ${instance.resource}: { kind: postgres, database: ${instance.resource} }\n`}
              />
            )}
          </div>
        </SectionCard>
        {standalone && (
          <SectionCard
            title={t("postgres.bindings")}
            description={t("postgres.bindingsHint")}
            flush
          >
            <DataTable
              bare
              id="postgres-bindings"
              columns={[
                {
                  id: "application",
                  header: t("databases.usedBy"),
                  sortable: true,
                },
                {
                  id: "environment",
                  header: t("postgres.environment"),
                  sortable: true,
                },
                { id: "resource", header: t("postgres.bindingName") },
              ]}
              empty={t("postgres.noBindings")}
              rows={instance.bindings.map((b) => ({
                id: `${b.application.id}/${b.environment}/${b.resource}`,
                sortValues: {
                  application: b.application.name,
                  environment: b.environment,
                },
                cells: {
                  application: (
                    <NameCell
                      icon={LayersIcon}
                      href={`/t/${tenant}/applications/${b.application.id}`}
                    >
                      {b.application.name}
                    </NameCell>
                  ),
                  environment: b.environment,
                  resource: <Code>{b.resource}</Code>,
                },
              }))}
            />
          </SectionCard>
        )}
        <SectionCard title={t("postgres.jobs")} flush>
          <DataTable
            bare
            id="postgres-jobs"
            // The API has no sort: these headers sort only the loaded page in the browser.
            columns={[
              { id: "job", header: t("postgres.job"), sortable: true },
              { id: "status", header: t("databases.status"), sortable: true },
              { id: "file", header: t("postgres.file") },
              {
                id: "requested",
                header: t("postgres.requested"),
                sortable: true,
              },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("postgres.noJobs")}
            emptyIcon={DownloadIcon}
            rows={jobs.jobs.map((job) => ({
              id: job.id,
              sortValues: {
                job: job.kind,
                status: job.status,
                requested: job.created_at,
              },
              cells: {
                job: (
                  <NameCell
                    icon={job.kind === "export" ? DownloadIcon : UploadIcon}
                    extra={
                      <span className="text-xs text-muted-foreground">
                        {job.format === "sql" ? "SQL" : "custom"}
                      </span>
                    }
                  >
                    {job.kind === "export"
                      ? t("postgres.kindExport")
                      : t("postgres.kindImport")}
                  </NameCell>
                ),
                status: (
                  <span className="flex flex-col items-start gap-1">
                    <StatusBadge
                      tone={TONE[job.status]}
                      pulse={
                        job.status === "pending" || job.status === "running"
                      }
                    >
                      {t(`postgres.status.${job.status}`)}
                    </StatusBadge>
                    {job.message && (
                      <span
                        className={
                          job.status === "failed"
                            ? "text-xs whitespace-normal text-destructive"
                            : "text-xs whitespace-normal text-muted-foreground"
                        }
                      >
                        {job.message}
                      </span>
                    )}
                  </span>
                ),
                file: (
                  <span className="flex flex-col">
                    <span className="truncate">{job.file_name ?? "–"}</span>
                    {job.bytes !== null && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {size.format(job.bytes / 1024 / 1024)} MiB
                      </span>
                    )}
                  </span>
                ),
                requested: (
                  <span className="flex flex-col">
                    <span>{date.format(new Date(job.created_at))}</span>
                    {job.requested_by && (
                      <span className="text-xs text-muted-foreground">
                        {job.requested_by}
                      </span>
                    )}
                  </span>
                ),
                actions:
                  deploy && job.downloadable ? (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      nativeButton={false}
                      aria-label={t("postgres.download")}
                      render={
                        <a
                          href={`${base}/download/${job.id}`}
                          title={
                            job.expires_at
                              ? t("postgres.expires", {
                                  date: date.format(new Date(job.expires_at)),
                                })
                              : t("postgres.download")
                          }
                        />
                      }
                    >
                      <DownloadIcon />
                    </Button>
                  ) : null,
              },
            }))}
          />
        </SectionCard>
        <Pager page={page} total={jobs.total} />
        {standalone && writable && (
          <DangerZone
            title={t("postgres.delete")}
            rows={[
              {
                title: t("postgres.delete"),
                description: bound
                  ? t("postgres.inUse", {
                      bindings: instance.bindings
                        .map((b) =>
                          t("postgres.bindingAs", {
                            application: b.application.name,
                            environment: b.environment,
                            resource: b.resource,
                          })
                        )
                        .join(", "),
                    })
                  : t("postgres.deleteHint"),
                action: bound ? null : (
                  <CreateDialog
                    variant="destructive"
                    icon={<Trash2Icon data-icon="inline-start" />}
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
                      className="font-mono"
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
