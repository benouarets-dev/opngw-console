import {
  ActivityIcon,
  AlertCircleIcon,
  ArrowLeftIcon,
  RotateCwIcon,
  WebhookIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { Code } from "@/components/app/code"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { CursorPager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiError, control, errorMessage } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { canDeploy, getTenant } from "@/lib/session"
import type {
  Application,
  ChangeStream,
  DatabaseWebhook,
  DatabaseWebhookDelivery,
} from "@/lib/types"

import { queuePage } from "../../queues/paths"
import { EnvironmentForm, MANIFEST_EXAMPLE } from "../parts"
import { changesApi, changesPage, webhookApi, webhooksPage } from "../paths"
import { retryWebhook } from "./actions"

/** Deliveries per page of the log. */
const LIMIT = 25

const DELIVERY_TONE: Record<DatabaseWebhookDelivery["status"], Tone> = {
  delivered: "success",
  failed: "danger",
  dropped: "warning",
}

/** Failing while it has attempts since its last success; otherwise healthy or not started. */
function stateOf(w: DatabaseWebhook): "failing" | "healthy" | "waiting" {
  if (w.attempts > 0) return "failing"
  return w.cursor || w.last_delivery_at ? "healthy" : "waiting"
}

const STATE_TONE = {
  failing: "danger",
  healthy: "success",
  waiting: "neutral",
} as const satisfies Record<ReturnType<typeof stateOf>, Tone>

const trailOf = (value: string | undefined) =>
  (value ?? "").split(",").filter(Boolean)

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tenant: string; application: string }>
}): Promise<Metadata> {
  const { tenant, application } = await params
  const [t, app] = await Promise.all([
    getT(),
    control<Application>(
      `/tenants/${tenant}/applications/${application}`
    ).catch(() => null),
  ])
  return {
    title: app
      ? `${t("appWebhooks.title")} · ${app.name}`
      : t("appWebhooks.title"),
  }
}

/**
 * Database webhooks of an application environment (opngw ADR-0128 §6): every webhook of the
 * environment's change streams with its target, filters, counters and retry state; one webhook's
 * delivery log (paged by cursor in the URL) and Retry for a failing one. Webhooks are declared in
 * `opngw.yaml` under the resource's `changes.webhooks` and change with a deployment.
 */
export default async function DatabaseWebhooksPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{
    env?: string
    webhook?: string
    c?: string
    t?: string
  }>
}) {
  const [{ tenant, application: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  let app: Application
  try {
    app = await control<Application>(`/tenants/${tenant}/applications/${id}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    throw error
  }
  const environment =
    app.environments.find((e) => e === query.env) ?? app.environments[0] ?? null
  let streams: ChangeStream[] | null = null
  let problem: string | null = null
  if (environment) {
    try {
      streams = (
        await control<{ streams: ChangeStream[] }>(
          changesApi(tenant, id, environment)
        )
      ).streams
    } catch (error) {
      problem =
        error instanceof ApiError && error.status === 404
          ? t("appChanges.notDeployed")
          : t("appChanges.unavailable", { error: errorMessage(error) })
    }
  }
  const webhooks = (streams ?? []).flatMap((s) =>
    s.webhooks.map((w) => ({
      stream: s,
      webhook: w,
      key: `${s.resource}/${w.name}`,
    }))
  )
  const selected = webhooks.find((w) => w.key === query.webhook) ?? null
  let deliveries: {
    list: DatabaseWebhookDelivery[]
    next: string | null
    error: string | null
  } | null = null
  if (environment && selected) {
    const search = new URLSearchParams({ limit: String(LIMIT) })
    if (query.c) search.set("cursor", query.c)
    deliveries = await control<{
      deliveries: DatabaseWebhookDelivery[]
      cursor: string | null
    }>(
      `${webhookApi(tenant, id, environment, selected.stream.resource, selected.webhook.name)}/deliveries?${search}`
    )
      .then((d) => ({ list: d.deliveries, next: d.cursor, error: null }))
      .catch((error: unknown) => ({
        list: [],
        next: null,
        error: errorMessage(error),
      }))
  }
  const deployable = canDeploy(entry)
  const number = new Intl.NumberFormat(locale)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const at = (value: string | null) =>
    value ? time.format(new Date(value)) : "–"
  const ms = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "millisecond",
    unitDisplay: "narrow",
  })
  const deliveryPager = () => {
    if (!environment || !selected || !deliveries) return undefined
    const trail = trailOf(query.t)
    if (!query.c && !deliveries.next) return undefined
    const page = trail.length + (query.c ? 2 : 1)
    const from = (page - 1) * LIMIT + 1
    const shown = deliveries.list.length
    return (
      <CursorPager
        href={(cursor, nextTrail) =>
          webhooksPage(tenant, id, environment, {
            webhook: selected.key,
            c: cursor,
            t: nextTrail.length > 0 ? nextTrail.join(",") : undefined,
          })
        }
        cursor={query.c}
        trail={trail}
        next={deliveries.next}
        range={t("appQueues.range", {
          page: String(page),
          from: String(shown > 0 ? from : 0),
          to: String(from + shown - 1),
        })}
      />
    )
  }

  return (
    <>
      <Link
        href={
          environment
            ? changesPage(tenant, id, environment)
            : `/t/${tenant}/applications/${id}`
        }
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        {environment ? t("appChanges.title") : app.name}
      </Link>
      <PageHeader
        title={t("appWebhooks.title")}
        description={t("appWebhooks.hint")}
        meta={
          environment ? (
            <span>
              {t("apps.environment")}: {environment}
            </span>
          ) : undefined
        }
      >
        {environment && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={changesPage(tenant, id, environment)} />}
          >
            <ActivityIcon data-icon="inline-start" />
            {t("appChanges.title")}
          </Button>
        )}
      </PageHeader>
      {environment && <EnvironmentForm app={app} environment={environment} />}
      {!environment ? (
        <EmptyState
          title={t("appChanges.noEnvironment")}
          description={t("appChanges.noEnvironmentHint")}
          icon={WebhookIcon}
        />
      ) : problem || !streams ? (
        <Alert>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : (
        <>
          <SectionCard title={t("appWebhooks.list")} flush>
            <DataTable
              bare
              id="database-webhooks"
              columns={[
                { id: "name", header: t("common.name"), sortable: true },
                { id: "target", header: t("appWebhooks.target") },
                { id: "filters", header: t("appWebhooks.filters") },
                { id: "state", header: t("common.status") },
                {
                  id: "delivered",
                  header: t("appWebhooks.delivered"),
                  align: "right",
                  sortable: true,
                },
                {
                  id: "dropped",
                  header: t("appWebhooks.dropped"),
                  align: "right",
                },
                { id: "last", header: t("appWebhooks.lastDelivery") },
                { id: "actions", header: "", align: "right", className: "w-0" },
              ]}
              empty={t("appWebhooks.empty")}
              emptyIcon={WebhookIcon}
              emptyDescription={t("appWebhooks.emptyHint")}
              rows={webhooks.map(({ stream, webhook: w, key }) => {
                const state = stateOf(w)
                return {
                  id: key,
                  sortValues: { name: key, delivered: w.delivered },
                  cells: {
                    name: (
                      <NameCell
                        icon={WebhookIcon}
                        href={webhooksPage(tenant, id, environment, {
                          webhook: key,
                        })}
                        description={stream.resource}
                      >
                        {w.name}
                      </NameCell>
                    ),
                    target: w.queue ? (
                      <Link
                        href={queuePage(tenant, id, environment, w.queue)}
                        className="underline-offset-4 hover:underline"
                      >
                        {t("appWebhooks.queue", { name: w.queue })}
                      </Link>
                    ) : (
                      t("appWebhooks.workflow", { name: w.workflow ?? "–" })
                    ),
                    filters: (
                      <span className="flex max-w-72 flex-col text-xs">
                        <span className="truncate">
                          {w.tables.length > 0
                            ? w.tables.join(", ")
                            : t("appChanges.allTables")}
                        </span>
                        <span className="truncate text-muted-foreground">
                          {w.events.length > 0
                            ? w.events.join(", ")
                            : t("appChanges.allOperations")}
                        </span>
                      </span>
                    ),
                    state: (
                      <span className="flex flex-col gap-1">
                        <StatusBadge tone={STATE_TONE[state]}>
                          {t(`appWebhooks.state.${state}`)}
                        </StatusBadge>
                        {state === "failing" && (
                          <span className="text-xs text-muted-foreground">
                            {t("appWebhooks.attempts", {
                              count: number.format(w.attempts),
                              at: at(w.next_attempt_at),
                            })}
                          </span>
                        )}
                      </span>
                    ),
                    delivered: (
                      <span className="tabular-nums">
                        {number.format(w.delivered)}
                      </span>
                    ),
                    dropped: (
                      <span
                        className={
                          w.dropped > 0
                            ? "text-warning tabular-nums"
                            : "tabular-nums"
                        }
                      >
                        {number.format(w.dropped)}
                      </span>
                    ),
                    last: (
                      <span className="whitespace-nowrap">
                        {at(w.last_delivery_at)}
                      </span>
                    ),
                    actions:
                      deployable && state === "failing" ? (
                        <ActionForm
                          action={retryWebhook.bind(
                            null,
                            tenant,
                            id,
                            environment,
                            stream.resource,
                            w.name
                          )}
                          submit={
                            <>
                              <RotateCwIcon data-icon="inline-start" />
                              {t("appWebhooks.retry")}
                            </>
                          }
                          success={t("appWebhooks.retried")}
                        />
                      ) : null,
                  },
                }
              })}
            />
          </SectionCard>
          {selected && deliveries && (
            <SectionCard
              title={t("appWebhooks.deliveries", {
                name: selected.webhook.name,
              })}
              description={t("appWebhooks.deliveriesHint")}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href={webhooksPage(tenant, id, environment)} />}
                >
                  {t("appWebhooks.closeLog")}
                </Button>
              }
              flush
            >
              {selected.webhook.last_error && (
                <div className="p-4 pb-0">
                  <Alert variant="destructive">
                    <AlertCircleIcon />
                    <AlertDescription>
                      {selected.webhook.last_error}
                    </AlertDescription>
                  </Alert>
                </div>
              )}
              {deliveries.error && (
                <div className="p-4 pb-0">
                  <Alert>
                    <AlertDescription>{deliveries.error}</AlertDescription>
                  </Alert>
                </div>
              )}
              <DataTable
                bare
                id="database-webhook-deliveries"
                footer={deliveryPager()}
                columns={[
                  { id: "started", header: t("appWebhooks.started") },
                  { id: "status", header: t("common.status") },
                  {
                    id: "events",
                    header: t("appWebhooks.events"),
                    align: "right",
                  },
                  {
                    id: "duration",
                    header: t("appWebhooks.duration"),
                    align: "right",
                  },
                  { id: "cursors", header: t("appWebhooks.cursors") },
                  { id: "error", header: t("appWebhooks.error") },
                ]}
                empty={t("appWebhooks.noDeliveries")}
                rows={deliveries.list.map((d, index) => ({
                  id: `${d.started_at}-${index}`,
                  cells: {
                    started: (
                      <span className="whitespace-nowrap">
                        {at(d.started_at)}
                      </span>
                    ),
                    status: (
                      <StatusBadge tone={DELIVERY_TONE[d.status] ?? "neutral"}>
                        {t(`appWebhooks.delivery.${d.status}`)}
                      </StatusBadge>
                    ),
                    events: (
                      <span className="tabular-nums">
                        {number.format(d.events)}
                      </span>
                    ),
                    duration: (
                      <span className="tabular-nums">
                        {ms.format(d.duration_ms)}
                      </span>
                    ),
                    cursors: (
                      <span className="font-mono text-xs whitespace-nowrap text-muted-foreground">
                        {d.first_cursor ?? "–"}
                        {d.last_cursor && d.last_cursor !== d.first_cursor
                          ? ` … ${d.last_cursor}`
                          : ""}
                      </span>
                    ),
                    error: d.error ? (
                      <span className="text-xs break-words text-destructive">
                        {d.error}
                      </span>
                    ) : (
                      ""
                    ),
                  },
                }))}
              />
            </SectionCard>
          )}
          <SectionCard
            title={t("appWebhooks.manage")}
            description={t("appWebhooks.manageHint")}
          >
            <Code language="yaml" title="opngw.yaml" value={MANIFEST_EXAMPLE} />
          </SectionCard>
        </>
      )}
    </>
  )
}
