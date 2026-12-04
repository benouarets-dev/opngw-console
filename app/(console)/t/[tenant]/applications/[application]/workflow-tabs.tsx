import { CalendarClockIcon, PlayIcon, WorkflowIcon } from "lucide-react"
import Link from "next/link"

import {
  CronRunBadge,
  INSTANCE_STATUSES,
  InstanceBadge,
} from "@/components/apps/workflow-status"
import { CreateDialog } from "@/components/app/create-dialog"
import { DataTable } from "@/components/app/data-table"
import { TextAreaField, TextField } from "@/components/page/fields"
import { NameCell } from "@/components/app/name-cell"
import { Pager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { ApiError, control, errorMessage } from "@/lib/control"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import type {
  Application,
  CronRun,
  WorkflowInstance,
  WorkflowInstanceStatus,
} from "@/lib/types"

import type { Context } from "./tabs"
import { startInstance } from "./workflows/actions"
import { customName } from "./workflows/instance-state"

/** The page parameter of the workflow and cron lists (`page` pages the deployments). */
const PAGE = "p"

/** Instances of one workflow in one environment (URL params `workflow`, `env`, `status`, `p`). */
export interface WorkflowsData {
  workflows: string[]
  workflow: string | null
  environment: string | null
  status: WorkflowInstanceStatus | undefined
  page: number
  instances: WorkflowInstance[]
  total: number
  error: string | null
}

export async function loadWorkflows(
  tenant: string,
  app: Application,
  query: { workflow?: string; env?: string; status?: string; p?: string }
): Promise<WorkflowsData> {
  const workflows = app.components
    .filter((c) => c.kind === "workflow")
    .map((c) => c.name)
  const workflow =
    workflows.find((w) => w === query.workflow) ?? workflows[0] ?? null
  const environment =
    app.environments.find((e) => e === query.env) ?? app.environments[0] ?? null
  const status = INSTANCE_STATUSES.find((s) => s === query.status)
  const page = pageOf(query.p)
  const data: WorkflowsData = {
    workflows,
    workflow,
    environment,
    status,
    page,
    instances: [],
    total: 0,
    error: null,
  }
  if (!workflow || !environment) return data
  const search = new URLSearchParams({
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  if (status) search.set("status", status)
  try {
    const result = await control<{
      instances: WorkflowInstance[]
      total: number
    }>(
      `/tenants/${tenant}/applications/${app.id}/environments/${encodeURIComponent(environment)}/workflows/${encodeURIComponent(workflow)}/instances?${search}`
    )
    return { ...data, ...result }
  } catch (error) {
    return { ...data, error: errorMessage(error) }
  }
}

/** Where an instance is shown. */
export const instanceHref = (
  tenant: string,
  app: string,
  environment: string,
  workflow: string,
  instance: string
) =>
  `/t/${tenant}/applications/${app}/workflows/${encodeURIComponent(environment)}/${encodeURIComponent(workflow)}/${instance}`

/** Instances of the application's workflows, with a filter and "Start instance" (ADR-0087). */
export function WorkflowsTab({
  ctx,
  data,
}: {
  ctx: Context
  data: WorkflowsData
}) {
  const { t, tenant, app } = ctx
  const { workflow, environment } = data
  if (!workflow || !environment) {
    return (
      <SectionCard title={t("appWorkflows.title")}>
        <p className="text-sm text-muted-foreground">
          {t("appWorkflows.noWorkflow")}
        </p>
      </SectionCard>
    )
  }
  const picker = (
    <form method="get" className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="tab" value="workflows" />
      {data.workflows.length > 1 && (
        <NativeSelect
          name="workflow"
          size="sm"
          defaultValue={workflow}
          aria-label={t("appWorkflows.workflow")}
        >
          {data.workflows.map((w) => (
            <NativeSelectOption key={w} value={w}>
              {w}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
      {app.environments.length > 1 && (
        <NativeSelect
          name="env"
          size="sm"
          defaultValue={environment}
          aria-label={t("apps.environment")}
        >
          {app.environments.map((e) => (
            <NativeSelectOption key={e} value={e}>
              {e}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
      <NativeSelect
        name="status"
        size="sm"
        defaultValue={data.status ?? ""}
        aria-label={t("apps.status")}
      >
        <NativeSelectOption value="">
          {t("appWorkflows.allStatuses")}
        </NativeSelectOption>
        {INSTANCE_STATUSES.map((s) => (
          <NativeSelectOption key={s} value={s}>
            {t(`appWorkflows.status.${s}`)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <Button type="submit" variant="outline" size="sm">
        {t("appWorkflows.show")}
      </Button>
    </form>
  )
  const start = ctx.deployable ? (
    <CreateDialog
      trigger={t("appWorkflows.start")}
      title={t("appWorkflows.start")}
      description={t("appWorkflows.startHint", { environment, workflow })}
      action={startInstance.bind(null, tenant, app.id, environment, workflow)}
      submit={t("appWorkflows.start")}
      icon={<PlayIcon data-icon="inline-start" />}
      size="sm"
    >
      <TextField
        id="workflow-instance-id"
        name="id"
        label={t("appWorkflows.customId")}
        description={t("appWorkflows.customIdHint")}
        maxLength={100}
        pattern="[A-Za-z0-9_][A-Za-z0-9_\-]{0,99}"
        autoComplete="off"
        className="font-mono"
      />
      <TextAreaField
        name="params"
        label={t("appWorkflows.params")}
        description={t("appWorkflows.paramsHint")}
        defaultValue="{}"
        rows={6}
        className="font-mono text-xs"
      />
    </CreateDialog>
  ) : null
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {picker}
        {start}
      </div>
      <SectionCard
        title={t("appWorkflows.title")}
        description={
          data.error
            ? t("appWorkflows.unavailable", { error: data.error })
            : t("appWorkflows.hint", { workflow, environment })
        }
        flush
      >
        <DataTable
          bare
          id="app-workflow-instances"
          columns={[
            { id: "instance", header: t("appWorkflows.instance") },
            { id: "status", header: t("apps.status"), sortable: true },
            { id: "progress", header: t("appWorkflows.progress") },
            {
              id: "created",
              header: t("appWorkflows.created"),
              sortable: true,
            },
            { id: "finished", header: t("appWorkflows.finished") },
          ]}
          empty={t("appWorkflows.empty")}
          emptyIcon={WorkflowIcon}
          rows={data.instances.map((i) => ({
            id: i.id,
            sortValues: { status: i.status, created: i.created_at },
            cells: {
              instance: (
                <NameCell
                  icon={WorkflowIcon}
                  href={instanceHref(
                    tenant,
                    app.id,
                    environment,
                    workflow,
                    i.id
                  )}
                >
                  <code className="font-mono text-xs" title={i.id}>
                    {customName(i) ?? i.id.slice(0, 8)}
                  </code>
                </NameCell>
              ),
              status: (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <InstanceBadge t={t} status={i.status} />
                  {i.paused_at && (
                    <Badge
                      variant="outline"
                      title={ctx.dateTime.format(new Date(i.paused_at))}
                    >
                      {t("appWorkflows.state.paused")}
                    </Badge>
                  )}
                </span>
              ),
              progress: (
                <span className="block max-w-sm text-xs whitespace-normal text-muted-foreground">
                  {[
                    i.waiting_for
                      ? t("appWorkflows.waitingFor", { event: i.waiting_for })
                      : null,
                    i.next_at
                      ? t("appWorkflows.nextAt", { time: ctx.ago(i.next_at) })
                      : null,
                    i.attempt > 0
                      ? t("appWorkflows.attempt", { count: String(i.attempt) })
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "–"}
                  {i.error && (
                    <span className="block truncate text-destructive">
                      {i.error}
                    </span>
                  )}
                </span>
              ),
              created: (
                <span
                  className="whitespace-nowrap text-muted-foreground"
                  title={ctx.dateTime.format(new Date(i.created_at))}
                >
                  {ctx.ago(i.created_at)}
                </span>
              ),
              finished: i.finished_at ? (
                <span
                  className="whitespace-nowrap text-muted-foreground"
                  title={ctx.dateTime.format(new Date(i.finished_at))}
                >
                  {ctx.duration(
                    Date.parse(i.finished_at) - Date.parse(i.created_at)
                  )}
                </span>
              ) : (
                <span className="text-muted-foreground">–</span>
              ),
            },
          }))}
        />
      </SectionCard>
      <Pager
        page={data.page}
        total={data.total}
        name={PAGE}
        params={{
          tab: "workflows",
          workflow: data.workflows.length > 1 ? workflow : undefined,
          env: app.environments.length > 1 ? environment : undefined,
          status: data.status,
        }}
      />
    </>
  )
}

/** A cron trigger of an environment's live version (`GET …/environments/{env}/cron`). */
export interface CronTrigger {
  component: string
  cron: string
  /** Whether the component is a workflow (a fire starts an instance). */
  workflow: boolean
  /** The next minute it fires (UTC); null when the expression never fires. */
  next_at: string | null
  /** Its newest fire. */
  last_run: CronRun | null
}

/**
 * The cron triggers of one environment (URL param `env`) and a page of the application's fires
 * (`p`).
 */
export interface CronData {
  environment: string | null
  triggers: CronTrigger[]
  /** Why the triggers could not be read; "notDeployed" when the environment has no live version. */
  triggersError: string | null
  page: number
  runs: CronRun[]
  total: number
  error: string | null
}

export async function loadCron(
  tenant: string,
  app: Application,
  query: { env?: string; p?: string }
): Promise<CronData> {
  const page = pageOf(query.p)
  const environment =
    app.environments.find((e) => e === query.env) ?? app.environments[0] ?? null
  const base = `/tenants/${tenant}/applications/${app.id}`
  const [triggers, runs] = await Promise.all([
    environment
      ? control<{ triggers: CronTrigger[] }>(
          `${base}/environments/${encodeURIComponent(environment)}/cron`
        )
          .then((r) => ({ triggers: r.triggers, triggersError: null }))
          .catch((error: unknown) => ({
            triggers: [] as CronTrigger[],
            triggersError:
              error instanceof ApiError && error.status === 404
                ? "notDeployed"
                : errorMessage(error),
          }))
      : { triggers: [] as CronTrigger[], triggersError: null },
    control<{ runs: CronRun[]; total: number }>(
      `${base}/triggers?${new URLSearchParams({
        offset: String((page - 1) * PAGE_SIZE),
        limit: String(PAGE_SIZE),
      })}`
    )
      .then((r) => ({ ...r, error: null }))
      .catch((error: unknown) => ({
        runs: [] as CronRun[],
        total: 0,
        error: errorMessage(error),
      })),
  ])
  return { environment, page, ...triggers, ...runs }
}

/**
 * The cron triggers (`triggers.cron`, `workflow.schedules`) of an environment's live version with
 * their next fire and newest run, and every fire of the application with its status, duration and
 * answer (ADR-0087 §7).
 */
export function CronTab({ ctx, data }: { ctx: Context; data: CronData }) {
  const { t, tenant, app, locale } = ctx
  const { environment } = data
  const ms = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "millisecond",
    unitDisplay: "narrow",
    maximumFractionDigits: 0,
  })
  const workflows = new Set(
    app.components.filter((c) => c.kind === "workflow").map((c) => c.name)
  )
  const key = (r: { component: string; cron: string }) =>
    `${r.component}|${r.cron}`
  const trigger = (r: CronRun) => (
    <span className="flex flex-wrap items-center gap-1.5">
      <code className="font-mono text-xs">{r.component}</code>
      <Badge variant="secondary" className="font-normal">
        {r.environment}
      </Badge>
    </span>
  )
  const when = (iso: string) => (
    <span
      className="whitespace-nowrap text-muted-foreground"
      title={ctx.dateTime.format(new Date(iso))}
    >
      {ctx.ago(iso)}
    </span>
  )
  const picker =
    app.environments.length > 1 ? (
      <form method="get" className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="tab" value="cron" />
        <NativeSelect
          name="env"
          size="sm"
          defaultValue={environment ?? ""}
          aria-label={t("apps.environment")}
        >
          {app.environments.map((e) => (
            <NativeSelectOption key={e} value={e}>
              {e}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button type="submit" variant="outline" size="sm">
          {t("appWorkflows.show")}
        </Button>
      </form>
    ) : null
  return (
    <>
      {picker}
      <SectionCard
        title={t("appCron.triggers")}
        description={
          data.triggersError === "notDeployed"
            ? t("appCron.notDeployed", { environment: environment ?? "" })
            : data.triggersError
              ? t("appCron.triggersUnavailable", { error: data.triggersError })
              : t("appCron.triggersHint", { environment: environment ?? "" })
        }
        flush
      >
        <DataTable
          bare
          id="app-cron-triggers"
          columns={[
            { id: "trigger", header: t("apps.component"), sortable: true },
            { id: "schedule", header: t("appCron.schedule") },
            { id: "next", header: t("appCron.nextAt"), sortable: true },
            { id: "last", header: t("appCron.lastRun"), sortable: true },
          ]}
          empty={t("appCron.noTriggers")}
          emptyIcon={CalendarClockIcon}
          rows={data.triggers.map((r) => ({
            id: key(r),
            sortValues: {
              trigger: key(r),
              next: r.next_at ?? "",
              last: r.last_run?.scheduled_at ?? "",
            },
            cells: {
              trigger: (
                <NameCell icon={CalendarClockIcon}>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <code className="font-mono text-xs">{r.component}</code>
                    {r.workflow && (
                      <Badge variant="secondary" className="font-normal">
                        {t("appCron.workflow")}
                      </Badge>
                    )}
                  </span>
                </NameCell>
              ),
              schedule: (
                <span className="flex items-center gap-1.5">
                  <code className="font-mono text-xs">{r.cron}</code>
                  <span className="text-xs text-muted-foreground">UTC</span>
                </span>
              ),
              next: r.next_at ? (
                when(r.next_at)
              ) : (
                <span className="text-muted-foreground">
                  {t("appCron.never")}
                </span>
              ),
              last: r.last_run ? (
                <span className="flex flex-wrap items-center gap-2">
                  <CronRunBadge t={t} status={r.last_run.status} />
                  {r.last_run.instance && r.workflow && environment ? (
                    <Link
                      href={instanceHref(
                        tenant,
                        app.id,
                        environment,
                        r.component,
                        r.last_run.instance
                      )}
                      className="hover:underline"
                    >
                      {when(r.last_run.scheduled_at)}
                    </Link>
                  ) : (
                    when(r.last_run.scheduled_at)
                  )}
                  {r.last_run.error && (
                    <span className="block max-w-xs truncate text-xs text-destructive">
                      {r.last_run.error}
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-muted-foreground">
                  {t("appCron.notYet")}
                </span>
              ),
            },
          }))}
        />
      </SectionCard>
      <SectionCard
        title={t("appCron.runs")}
        description={
          data.error
            ? t("appCron.unavailable", { error: data.error })
            : t("appCron.runsHint")
        }
        flush
      >
        <DataTable
          bare
          id="app-cron-runs"
          columns={[
            {
              id: "scheduled",
              header: t("appCron.scheduledAt"),
              sortable: true,
            },
            { id: "trigger", header: t("apps.component") },
            { id: "status", header: t("apps.status"), sortable: true },
            { id: "duration", header: t("appWorkflows.duration") },
            { id: "response", header: t("appCron.response") },
          ]}
          empty={t("appCron.noRuns")}
          emptyIcon={CalendarClockIcon}
          rows={data.runs.map((r) => ({
            id: `${r.environment}|${key(r)}|${r.scheduled_at}`,
            sortValues: { scheduled: r.scheduled_at, status: r.status },
            cells: {
              scheduled: when(r.scheduled_at),
              trigger: (
                <span className="flex flex-col items-start gap-1">
                  {trigger(r)}
                  <code className="font-mono text-xs text-muted-foreground">
                    {r.cron}
                  </code>
                </span>
              ),
              status: (
                <span className="flex flex-col items-start gap-1">
                  <CronRunBadge t={t} status={r.status} />
                  {r.error && (
                    <span className="max-w-xs text-xs whitespace-normal text-destructive">
                      {r.error}
                    </span>
                  )}
                </span>
              ),
              duration: (
                <span className="text-muted-foreground tabular-nums">
                  {r.duration_ms !== null ? ms.format(r.duration_ms) : "–"}
                </span>
              ),
              response: r.instance ? (
                workflows.has(r.component) ? (
                  <Link
                    href={instanceHref(
                      tenant,
                      app.id,
                      r.environment,
                      r.component,
                      r.instance
                    )}
                    className="font-mono text-xs hover:underline"
                  >
                    {t("appCron.instance", { id: r.instance.slice(0, 8) })}
                  </Link>
                ) : (
                  <code className="font-mono text-xs">
                    {r.instance.slice(0, 8)}
                  </code>
                )
              ) : (
                <span className="text-muted-foreground tabular-nums">
                  {r.http_status ?? "–"}
                </span>
              ),
            },
          }))}
        />
      </SectionCard>
      <Pager
        page={data.page}
        total={data.total}
        name={PAGE}
        params={{
          tab: "cron",
          env:
            app.environments.length > 1
              ? (environment ?? undefined)
              : undefined,
        }}
      />
    </>
  )
}
