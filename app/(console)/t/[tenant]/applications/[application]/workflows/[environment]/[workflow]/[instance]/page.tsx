import {
  ArrowLeftIcon,
  HistoryIcon,
  OctagonXIcon,
  PauseIcon,
  PlayIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SendIcon,
  WorkflowIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import {
  finished,
  InstanceBadge,
  StepBadge,
} from "@/components/apps/workflow-status"
import { ActionForm } from "@/components/app/action-form"
import { Code } from "@/components/app/code"
import { CopyButton } from "@/components/app/copy-button"
import { CreateDialog } from "@/components/app/create-dialog"
import { DataTable } from "@/components/app/data-table"
import { CursorPager } from "@/components/app/pager"
import { DetailList } from "@/components/opngw/detail-list"
import { TextAreaField, TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { SectionCard } from "@/components/app/section-card"
import { ApiError, control, errorMessage } from "@/lib/control"
import type { MessageKey, Translate } from "@/lib/i18n"
import { getLocale, getT } from "@/lib/i18n/server"
import { canDeploy, getTenant } from "@/lib/session"
import type { Application } from "@/lib/types"

import {
  pauseInstance,
  restartInstance,
  resumeInstance,
  retryInstance,
  sendEvent,
  terminateInstance,
} from "../../../actions"
import {
  customName,
  StateBadge,
  type SteerableInstance,
} from "../../../instance-state"

type Params = {
  tenant: string
  application: string
  environment: string
  workflow: string
  instance: string
}

/** History entries per page (the API allows 1–500). */
const LIMIT = 50

/** URL state: the history's cursor and the cursors of the pages before it. */
type Query = { hc?: string; ht?: string }

/** An entry of an instance's history (ADR-0087 §7). */
interface HistoryEvent {
  seq: number
  at: string
  type: string
  step: string | null
  detail: Record<string, unknown> | null
}

const HISTORY_TYPES = [
  "created",
  "call",
  "step",
  "sleeping",
  "waiting",
  "retrying",
  "complete",
  "errored",
  "terminated",
  "paused",
  "resumed",
  "restarted",
  "retried",
  "event",
] as const

const HISTORY_TONE: Partial<Record<string, Tone>> = {
  call: "info",
  waiting: "warning",
  retrying: "warning",
  complete: "success",
  errored: "danger",
  retried: "info",
  restarted: "info",
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>
}): Promise<Metadata> {
  const { workflow, instance } = await params
  return {
    title: `${decodeURIComponent(workflow)} · ${instance.slice(0, 8)}`,
  }
}

const pretty = (value: unknown) => JSON.stringify(value, null, 2) ?? "null"

/**
 * One workflow instance (ADR-0087): its status, parameters, output or error, its steps with
 * their attempts, output and error, and its history a page at a time (cursor in the URL); send it
 * an event or terminate it while it has not ended, retry it once it errored. Since ADR-0091 also
 * the id code gave it, its state in Cloudflare's words, pause or resume while it has not ended
 * and restart in any state.
 */
export default async function WorkflowInstancePage({
  params,
  searchParams,
}: {
  params: Promise<Params>
  searchParams: Promise<Query>
}) {
  const [p, query] = await Promise.all([params, searchParams])
  const { tenant, application: id } = p
  const environment = decodeURIComponent(p.environment)
  const workflow = decodeURIComponent(p.workflow)
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const api = `/tenants/${tenant}/applications/${id}/environments/${encodeURIComponent(environment)}/workflows/${encodeURIComponent(workflow)}/instances/${encodeURIComponent(p.instance)}`
  const cursor = query.hc || undefined
  const trail = (query.ht ?? "").split(",").filter(Boolean)
  let app: Application
  let instance: SteerableInstance
  let history: {
    events: HistoryEvent[]
    next: string | null
    error: string | null
  }
  try {
    ;[app, instance, history] = await Promise.all([
      control<Application>(`/tenants/${tenant}/applications/${id}`),
      control<SteerableInstance>(api),
      control<{ events: HistoryEvent[]; cursor: string | null }>(
        `${api}/history?${new URLSearchParams({
          limit: String(LIMIT),
          ...(cursor ? { cursor } : {}),
        })}`
      )
        .then((r) => ({ events: r.events, next: r.cursor, error: null }))
        .catch((error: unknown) => ({
          events: [] as HistoryEvent[],
          next: null,
          error: errorMessage(error),
        })),
    ])
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.status === 400)
    ) {
      notFound()
    }
    throw error
  }
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })
  const at = (iso: string | null) =>
    iso ? dateTime.format(new Date(iso)) : "–"
  const ms = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "millisecond",
    unitDisplay: "narrow",
    maximumFractionDigits: 0,
  })
  const took = (from: string, to: string | null) =>
    to ? ms.format(Math.max(0, Date.parse(to) - Date.parse(from))) : "–"
  const open = !finished(instance.status)
  const deployable = canDeploy(entry) && open
  const retryable = canDeploy(entry) && instance.status === "errored"
  // Pause, resume and restart come with `state` (ADR-0091); older control planes have neither.
  const steerable = canDeploy(entry) && instance.state !== undefined
  const paused = Boolean(instance.paused_at)
  const name = customName(instance)
  const steer = (
    action:
      typeof pauseInstance | typeof resumeInstance | typeof restartInstance
  ) => action.bind(null, tenant, id, environment, workflow, instance.id)
  const self = `/t/${tenant}/applications/${id}/workflows/${encodeURIComponent(environment)}/${encodeURIComponent(workflow)}/${encodeURIComponent(p.instance)}`
  const historyPage = trail.length + (cursor ? 2 : 1)
  const historyFrom = (historyPage - 1) * LIMIT + 1
  const steps = instance.steps ?? []
  const list = `/t/${tenant}/applications/${id}?${new URLSearchParams({
    tab: "workflows",
    workflow,
    env: environment,
  })}`
  return (
    <>
      <Link
        href={list}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        {t("appWorkflows.back", { application: app.name })}
      </Link>
      <PageHeader
        title={workflow}
        badge={
          instance.state !== undefined ? (
            <StateBadge t={t} state={instance.state} />
          ) : (
            <InstanceBadge t={t} status={instance.status} />
          )
        }
        meta={
          <>
            {name && (
              <span className="inline-flex items-center gap-1">
                {t("appWorkflows.name")}:{" "}
                <code className="font-mono text-xs">{name}</code>
                <CopyButton value={name} label={t("appWorkflows.copyName")} />
              </span>
            )}
            <span>
              {t("apps.environment")}: {environment}
            </span>
            <span>
              {t("appWorkflows.created")}: {at(instance.created_at)}
            </span>
            <span className="inline-flex items-center gap-1">
              <code className="font-mono text-xs">{instance.id}</code>
              <CopyButton value={instance.id} label={t("apps.copyId")} />
            </span>
          </>
        }
      >
        {steerable && open && !paused && (
          <ActionForm
            action={steer(pauseInstance)}
            submit={
              <>
                <PauseIcon data-icon="inline-start" />
                {t("appWorkflows.pause")}
              </>
            }
            success={t("appWorkflows.paused")}
            variant="outline"
          />
        )}
        {steerable && open && paused && (
          <ActionForm
            action={steer(resumeInstance)}
            submit={
              <>
                <PlayIcon data-icon="inline-start" />
                {t("appWorkflows.resume")}
              </>
            }
            success={t("appWorkflows.resumed")}
            variant="outline"
          />
        )}
        {steerable && (
          <ActionForm
            action={steer(restartInstance)}
            submit={
              <>
                <RefreshCwIcon data-icon="inline-start" />
                {t("appWorkflows.restart")}
              </>
            }
            confirm={t("appWorkflows.restartConfirm")}
            confirmLabel={t("appWorkflows.restart")}
            success={t("appWorkflows.restarted")}
            variant="outline"
          />
        )}
        {deployable && (
          <>
            <CreateDialog
              trigger={t("appWorkflows.sendEvent")}
              title={t("appWorkflows.sendEvent")}
              description={t("appWorkflows.sendEventHint")}
              action={sendEvent.bind(
                null,
                tenant,
                id,
                environment,
                workflow,
                instance.id
              )}
              submit={t("appWorkflows.sendEvent")}
              icon={<SendIcon data-icon="inline-start" />}
              variant="outline"
            >
              <TextField
                name="type"
                label={t("appWorkflows.eventType")}
                defaultValue={instance.waiting_for ?? ""}
                required
                maxLength={256}
              />
              <TextAreaField
                name="payload"
                label={t("appWorkflows.payload")}
                description={t("appWorkflows.payloadHint")}
                defaultValue="{}"
                rows={6}
                className="font-mono text-xs"
              />
            </CreateDialog>
            <ActionForm
              action={terminateInstance.bind(
                null,
                tenant,
                id,
                environment,
                workflow,
                instance.id
              )}
              submit={
                <>
                  <OctagonXIcon data-icon="inline-start" />
                  {t("appWorkflows.terminate")}
                </>
              }
              confirm={t("appWorkflows.terminateConfirm")}
              confirmLabel={t("appWorkflows.terminate")}
              success={t("appWorkflows.terminated")}
              variant="destructive"
            />
          </>
        )}
        {retryable && (
          <ActionForm
            action={retryInstance.bind(
              null,
              tenant,
              id,
              environment,
              workflow,
              instance.id
            )}
            submit={
              <>
                <RotateCcwIcon data-icon="inline-start" />
                {t("appWorkflows.retry")}
              </>
            }
            confirm={t("appWorkflows.retryConfirm")}
            confirmLabel={t("appWorkflows.retry")}
            success={t("appWorkflows.retried")}
          />
        )}
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          {instance.error && (
            <SectionCard title={t("appWorkflows.error")}>
              <p className="text-sm whitespace-pre-wrap text-destructive">
                {instance.error}
              </p>
            </SectionCard>
          )}
          <SectionCard
            title={t("appWorkflows.steps")}
            description={t("appWorkflows.stepsHint")}
            flush
          >
            <DataTable
              bare
              id="workflow-steps"
              columns={[
                { id: "name", header: t("appWorkflows.step") },
                { id: "status", header: t("apps.status") },
                {
                  id: "attempts",
                  header: t("appWorkflows.attempts"),
                  align: "right",
                },
                { id: "started", header: t("appWorkflows.started") },
                { id: "duration", header: t("appWorkflows.duration") },
                { id: "result", header: t("appWorkflows.result") },
              ]}
              empty={t("appWorkflows.noSteps")}
              emptyIcon={WorkflowIcon}
              rows={steps.map((s, i) => ({
                id: `${i}|${s.name}`,
                cells: {
                  name: <code className="font-mono text-xs">{s.name}</code>,
                  status: <StepBadge t={t} status={s.status} />,
                  attempts: <span className="tabular-nums">{s.attempts}</span>,
                  started: (
                    <span className="whitespace-nowrap text-muted-foreground">
                      {at(s.started_at)}
                    </span>
                  ),
                  duration: (
                    <span className="text-muted-foreground tabular-nums">
                      {took(s.started_at, s.finished_at)}
                    </span>
                  ),
                  result: s.error ? (
                    <span className="block max-w-sm text-xs whitespace-pre-wrap text-destructive">
                      {s.error}
                    </span>
                  ) : s.output !== null && s.output !== undefined ? (
                    <details className="max-w-sm [&_summary::-webkit-details-marker]:hidden">
                      <summary className="cursor-pointer list-none text-xs text-muted-foreground hover:text-foreground">
                        {t("appWorkflows.output")}
                      </summary>
                      <Code
                        value={pretty(s.output)}
                        language="json"
                        size="sm"
                        wrap
                        className="mt-2"
                        contentClassName="max-h-64"
                      />
                    </details>
                  ) : (
                    <span className="text-muted-foreground">–</span>
                  ),
                },
              }))}
            />
          </SectionCard>
          <SectionCard
            title={t("appWorkflows.history")}
            description={t("appWorkflows.historyHint")}
            flush
          >
            {history.error ? (
              <p className="px-4 py-6 text-sm text-destructive">
                {t("appWorkflows.historyUnavailable", {
                  error: history.error,
                })}
              </p>
            ) : (
              <DataTable
                bare
                id="workflow-history"
                footer={
                  cursor || history.next ? (
                    <CursorPager
                      href={(c, nextTrail) => {
                        const search = new URLSearchParams()
                        if (c) search.set("hc", c)
                        if (nextTrail.length > 0)
                          search.set("ht", nextTrail.join(","))
                        const s = search.toString()
                        return s ? `${self}?${s}` : self
                      }}
                      cursor={cursor}
                      trail={trail}
                      next={history.next}
                      range={t("appWorkflows.historyRange", {
                        page: String(historyPage),
                        from: String(
                          history.events.length > 0 ? historyFrom : 0
                        ),
                        to: String(historyFrom + history.events.length - 1),
                      })}
                    />
                  ) : undefined
                }
                columns={[
                  { id: "seq", header: "#", align: "right", className: "w-0" },
                  { id: "at", header: t("appWorkflows.historyAt") },
                  { id: "type", header: t("appWorkflows.historyType") },
                  { id: "step", header: t("appWorkflows.step") },
                  { id: "detail", header: t("appWorkflows.historyDetail") },
                ]}
                empty={t("appWorkflows.noHistory")}
                emptyIcon={HistoryIcon}
                rows={history.events.map((e) => ({
                  id: String(e.seq),
                  cells: {
                    seq: (
                      <span className="text-muted-foreground tabular-nums">
                        {e.seq}
                      </span>
                    ),
                    at: (
                      <span className="whitespace-nowrap text-muted-foreground">
                        {at(e.at)}
                      </span>
                    ),
                    type: <HistoryBadge t={t} type={e.type} />,
                    step: e.step ? (
                      <code className="font-mono text-xs">{e.step}</code>
                    ) : (
                      <span className="text-muted-foreground">–</span>
                    ),
                    detail: (
                      <HistoryDetail
                        t={t}
                        detail={e.detail}
                        at={at}
                        ms={(value) => ms.format(value)}
                      />
                    ),
                  },
                }))}
              />
            )}
          </SectionCard>
          {instance.output !== null && instance.output !== undefined && (
            <SectionCard title={t("appWorkflows.output")}>
              <Code
                value={pretty(instance.output)}
                language="json"
                size="sm"
                wrap
                contentClassName="max-h-96"
              />
            </SectionCard>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <DetailList
            title={t("appWorkflows.facts")}
            rows
            items={[
              ...(instance.state !== undefined
                ? [
                    {
                      label: t("appWorkflows.stateLabel"),
                      value: <StateBadge t={t} state={instance.state} />,
                    },
                  ]
                : []),
              {
                label:
                  instance.state !== undefined
                    ? t("appWorkflows.engineStatus")
                    : t("apps.status"),
                value: <InstanceBadge t={t} status={instance.status} />,
              },
              ...(instance.state !== undefined
                ? [
                    {
                      label: t("appWorkflows.pausedAt"),
                      value: at(instance.paused_at ?? null),
                    },
                  ]
                : []),
              {
                label: t("appWorkflows.waitingForLabel"),
                value: instance.waiting_for ? (
                  <code className="font-mono text-xs">
                    {instance.waiting_for}
                  </code>
                ) : (
                  "–"
                ),
              },
              {
                label: t("appWorkflows.nextCall"),
                value: at(instance.next_at),
              },
              {
                label: t("appWorkflows.attempts"),
                value: <span className="tabular-nums">{instance.attempt}</span>,
              },
              {
                label: t("appWorkflows.updated"),
                value: at(instance.updated_at),
              },
              {
                label: t("appWorkflows.finished"),
                value: at(instance.finished_at),
              },
            ]}
          />
          <SectionCard title={t("appWorkflows.paramsTitle")}>
            <Code
              value={pretty(instance.params)}
              language="json"
              size="sm"
              wrap
              contentClassName="max-h-96"
            />
          </SectionCard>
        </div>
      </div>
    </>
  )
}

/** The type of a history entry. */
function HistoryBadge({ t, type }: { t: Translate; type: string }) {
  const known = (HISTORY_TYPES as readonly string[]).includes(type)
  return (
    <StatusBadge tone={HISTORY_TONE[type] ?? "neutral"}>
      {known ? t(`appWorkflows.history.${type}` as MessageKey) : type}
    </StatusBadge>
  )
}

const DETAIL_LABELS: Record<string, MessageKey> = {
  by: "appWorkflows.detail.by",
  duration_ms: "appWorkflows.duration",
  http_status: "appWorkflows.detail.httpStatus",
  status: "apps.status",
  attempts: "appWorkflows.attempts",
  attempt: "appWorkflows.detail.attempt",
  next_at: "appWorkflows.nextCall",
  event: "appWorkflows.waitingForLabel",
  type: "appWorkflows.eventType",
  dropped_steps: "appWorkflows.detail.droppedSteps",
}

/** What else a history entry knows: labelled facts, and its error in red. */
function HistoryDetail({
  t,
  detail,
  at,
  ms,
}: {
  t: Translate
  detail: Record<string, unknown> | null
  at: (iso: string | null) => string
  ms: (value: number) => string
}) {
  if (!detail || Object.keys(detail).length === 0) {
    return <span className="text-muted-foreground">–</span>
  }
  const value = (key: string, v: unknown) => {
    if (key === "duration_ms" && typeof v === "number") return ms(v)
    if (key === "next_at" && typeof v === "string") return at(v)
    if (Array.isArray(v)) return v.map((x) => String(x)).join(", ")
    if (v !== null && typeof v === "object") return JSON.stringify(v)
    return String(v)
  }
  const facts = Object.entries(detail).filter(
    ([key, v]) => key !== "error" && v !== null && v !== undefined
  )
  const error = typeof detail.error === "string" ? detail.error : null
  return (
    <span className="flex max-w-md flex-col gap-1 text-xs whitespace-normal">
      {facts.length > 0 && (
        <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
          {facts.map(([key, v]) => (
            <span key={key}>
              {DETAIL_LABELS[key] ? t(DETAIL_LABELS[key]) : key}:{" "}
              <span className="text-foreground">{value(key, v)}</span>
            </span>
          ))}
        </span>
      )}
      {error && (
        <span className="whitespace-pre-wrap text-destructive">{error}</span>
      )}
    </span>
  )
}
