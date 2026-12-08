import {
  ActivityIcon,
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  KeyRoundIcon,
  PlugZapIcon,
  RadioTowerIcon,
  RefreshCwIcon,
  ShieldOffIcon,
  UnplugIcon,
  WebhookIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { Code } from "@/components/app/code"
import { CopyValue } from "@/components/app/copy-button"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { CursorPager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiError, control, errorMessage } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import {
  appliedNotice,
  connectionsPath,
  CONNECTIONS_LIMIT,
  realtimeApi,
  realtimeOverview,
  trailOf,
} from "@/lib/realtime-changes"
import { canDeploy, getTenant } from "@/lib/session"
import type {
  Application,
  ChangeStream,
  RealtimeChanges,
  RealtimeChangesSettings,
  RealtimeConnection,
} from "@/lib/types"

import { EnvironmentForm } from "../parts"
import { changesApi, changesPage, realtimePage, webhooksPage } from "../paths"
import {
  applyRealtime,
  kickRealtimeConnection,
  revokeRealtimeTokens,
  rotateRealtimeKey,
} from "./actions"

const STATUS_TONE: Record<RealtimeChanges["status"], Tone> = {
  starting: "neutral",
  active: "success",
  reset: "warning",
  error: "danger",
}

/** The manifest lines that turn realtime changes on (ADR-0170 §6). */
const REALTIME_EXAMPLE = `resources:
  db:
    kind: postgres            # or sqlite
    changes:
      tables: [todos, messages]
      realtime:               # or realtime: true
        tables: [todos]       # default: every captured table
        deletes: { todos: keys }  # keys | none
        anon: false
        rules:                # SQLite only, one per table
          todos: { owner: user_id }
`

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
      ? `${t("appRealtime.title")} · ${app.name}`
      : t("appRealtime.title"),
  }
}

/**
 * Realtime changes of an application environment (opngw ADR-0170 §7): the streams that push
 * changes to browsers with their tables, DELETE delivery, anon and live counts; the public key and
 * WebSocket URL; rotating the key, revoking every changes token and applying realtime at once
 * (a short restart); the open connections (paged by cursor in the URL) with kick.
 */
export default async function RealtimeChangesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{
    env?: string
    c?: string
    t?: string
    applied?: string
    restarted?: string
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
  const overview = realtimeOverview(streams ?? [])
  const enabled = environment !== null && overview.streams.length > 0
  const base = environment ? realtimeApi(tenant, id, environment) : ""
  // The public key is created on its first read: only read it once realtime is on.
  const [settings, connections] = enabled
    ? await Promise.all([
        control<RealtimeChangesSettings>(base).catch(
          (error: unknown) => errorMessage(error) as string
        ),
        control<{ connections: RealtimeConnection[]; cursor: string | null }>(
          connectionsPath(base, query.c)
        )
          .then((c) => ({ list: c.connections, next: c.cursor, error: null }))
          .catch((error: unknown) => ({
            list: [] as RealtimeConnection[],
            next: null,
            error: errorMessage(error),
          })),
      ])
    : [null, null]
  const notice = appliedNotice(query)
  const deployable = canDeploy(entry)
  const number = new Intl.NumberFormat(locale)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const at = (value: string | null) =>
    value ? time.format(new Date(value)) : "–"
  const pager = () => {
    if (!environment || !connections) return undefined
    if (!query.c && !connections.next) return undefined
    const trail = trailOf(query.t)
    const page = trail.length + (query.c ? 2 : 1)
    const from = (page - 1) * CONNECTIONS_LIMIT + 1
    const shown = connections.list.length
    return (
      <CursorPager
        href={(cursor, nextTrail) =>
          realtimePage(tenant, id, environment, {
            c: cursor,
            t: nextTrail.length > 0 ? nextTrail.join(",") : undefined,
          })
        }
        cursor={query.c}
        trail={trail}
        next={connections.next}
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
        title={t("appRealtime.title")}
        description={t("appRealtime.hint")}
        meta={
          environment ? (
            <span>
              {t("apps.environment")}: {environment}
            </span>
          ) : undefined
        }
      >
        {environment && (
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={changesPage(tenant, id, environment)} />}
            >
              <ActivityIcon data-icon="inline-start" />
              {t("appChanges.title")}
            </Button>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={webhooksPage(tenant, id, environment)} />}
            >
              <WebhookIcon data-icon="inline-start" />
              {t("appWebhooks.title")}
            </Button>
          </>
        )}
      </PageHeader>
      {environment && <EnvironmentForm app={app} environment={environment} />}
      {notice && (
        <Alert>
          <CheckCircle2Icon />
          <AlertDescription>
            {notice.restart === "short"
              ? t("appRealtime.appliedShort", {
                  resources: notice.resources.join(", "),
                })
              : t("appRealtime.appliedNone")}
          </AlertDescription>
        </Alert>
      )}
      {!environment ? (
        <EmptyState
          title={t("appChanges.noEnvironment")}
          description={t("appChanges.noEnvironmentHint")}
          icon={RadioTowerIcon}
        />
      ) : problem || !streams ? (
        <Alert>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : !enabled ? (
        <>
          <EmptyState
            title={t("appRealtime.empty")}
            description={t("appRealtime.emptyHint")}
            icon={RadioTowerIcon}
          />
          <Code language="yaml" title="opngw.yaml" value={REALTIME_EXAMPLE} />
        </>
      ) : (
        <>
          {typeof settings === "string" ? (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{settings}</AlertDescription>
            </Alert>
          ) : (
            settings && (
              <DetailList
                title={t("appRealtime.connect")}
                description={t("appRealtime.connectHint")}
                columns={2}
                items={[
                  {
                    label: t("appRealtime.publicKey"),
                    value: <CopyValue value={settings.public_key} />,
                  },
                  {
                    label: t("appRealtime.url"),
                    value: settings.url ? (
                      <CopyValue value={settings.url} />
                    ) : (
                      <span className="text-muted-foreground">
                        {t("appRealtime.noUrl")}
                      </span>
                    ),
                  },
                  {
                    label: t("appRealtime.tokenVersion"),
                    value: (
                      <span className="tabular-nums">
                        {number.format(settings.token_version)}
                      </span>
                    ),
                  },
                  {
                    label: t("appRealtime.rotatedAt"),
                    value: settings.rotated_at
                      ? at(settings.rotated_at)
                      : t("appRealtime.createdAt", {
                          at: at(settings.created_at),
                        }),
                  },
                  {
                    label: t("appRealtime.connectionsTotal"),
                    value: (
                      <span className="tabular-nums">
                        {t("appRealtime.counts", {
                          connections: number.format(overview.connections),
                          subscriptions: number.format(overview.subscriptions),
                        })}
                      </span>
                    ),
                  },
                  {
                    label: t("appRealtime.limits"),
                    value: (
                      <span className="text-xs">
                        {t("appRealtime.limitsValue", {
                          environment: number.format(
                            settings.limits.connections_per_environment
                          ),
                          tenant: number.format(
                            settings.limits.connections_per_tenant
                          ),
                          channels: number.format(
                            settings.limits.channels_per_connection
                          ),
                          bindings: number.format(
                            settings.limits.bindings_per_channel
                          ),
                          events: number.format(
                            settings.limits.events_per_second
                          ),
                          ttl: number.format(
                            Math.round(
                              settings.limits.token_ttl_max_seconds / 60
                            )
                          ),
                          replay: number.format(settings.limits.replay_events),
                        })}
                      </span>
                    ),
                  },
                ]}
              />
            )
          )}
          {overview.streams.map((s) => (
            <SectionCard
              key={s.resource}
              title={s.resource}
              description={t("appRealtime.streamHint", { engine: s.engine })}
              action={
                <StatusBadge tone={STATUS_TONE[s.status] ?? "neutral"}>
                  {t(`appChanges.status.${s.status}`)}
                </StatusBadge>
              }
              flush
            >
              {s.error && (
                <div className="p-4 pb-0">
                  <Alert variant="destructive">
                    <AlertCircleIcon />
                    <AlertDescription>{s.error}</AlertDescription>
                  </Alert>
                </div>
              )}
              <DetailList
                bare
                className="p-4"
                columns={3}
                items={[
                  {
                    label: t("appRealtime.anon"),
                    value: s.anon
                      ? t("appRealtime.anonOn")
                      : t("appRealtime.anonOff"),
                  },
                  {
                    label: t("appRealtime.connections"),
                    value: (
                      <span className="tabular-nums">
                        {t("appRealtime.counts", {
                          connections: number.format(s.connections),
                          subscriptions: number.format(s.subscriptions),
                        })}
                      </span>
                    ),
                  },
                  {
                    label: t("appChanges.head"),
                    value: (
                      <span className="font-mono text-xs">{s.head ?? "–"}</span>
                    ),
                  },
                ]}
              />
              <DataTable
                bare
                id={`realtime-tables-${s.resource}`}
                columns={[
                  { id: "table", header: t("appRealtime.table") },
                  { id: "deletes", header: t("appRealtime.deletes") },
                  ...(s.engine === "sqlite"
                    ? [{ id: "rule", header: t("appRealtime.rule") }]
                    : []),
                ]}
                empty={t("appRealtime.allTables")}
                rows={s.tables.map((table) => ({
                  id: table.name,
                  cells: {
                    table: (
                      <span className="font-mono text-xs">{table.name}</span>
                    ),
                    deletes: t(
                      table.deletes === "keys"
                        ? "appRealtime.deletesKeys"
                        : "appRealtime.deletesNone"
                    ),
                    rule: (
                      <span className="font-mono text-xs">
                        {table.rule ?? "–"}
                      </span>
                    ),
                  },
                }))}
              />
            </SectionCard>
          ))}
          {connections && (
            <SectionCard
              title={t("appRealtime.connectionList")}
              description={t("appRealtime.connectionListHint")}
              flush
            >
              {connections.error && (
                <div className="p-4 pb-0">
                  <Alert>
                    <AlertDescription>{connections.error}</AlertDescription>
                  </Alert>
                </div>
              )}
              <DataTable
                bare
                id="realtime-connections"
                footer={pager()}
                columns={[
                  { id: "connection", header: t("appRealtime.connection") },
                  { id: "connected", header: t("appRealtime.connectedAt") },
                  {
                    id: "channels",
                    header: t("appRealtime.channels"),
                    align: "right",
                  },
                  {
                    id: "subscriptions",
                    header: t("appRealtime.subscriptions"),
                    align: "right",
                  },
                  { id: "resources", header: t("appRealtime.resources") },
                  {
                    id: "dropped",
                    header: t("appRealtime.dropped"),
                    align: "right",
                  },
                  {
                    id: "actions",
                    header: "",
                    align: "right",
                    className: "w-0",
                  },
                ]}
                empty={t("appRealtime.noConnections")}
                emptyIcon={PlugZapIcon}
                rows={connections.list.map((c) => ({
                  id: c.id,
                  cells: {
                    connection: (
                      <NameCell
                        icon={PlugZapIcon}
                        description={
                          <span className="font-mono">{c.id.slice(0, 8)}</span>
                        }
                      >
                        {c.subject ?? t("appRealtime.anonymous")}
                      </NameCell>
                    ),
                    connected: (
                      <span className="whitespace-nowrap">
                        {at(c.connected_at)}
                      </span>
                    ),
                    channels: (
                      <span className="tabular-nums">
                        {number.format(c.channels)}
                      </span>
                    ),
                    subscriptions: (
                      <span className="tabular-nums">
                        {number.format(c.subscriptions)}
                      </span>
                    ),
                    resources:
                      c.resources.length > 0 ? c.resources.join(", ") : "–",
                    dropped: (
                      <span
                        className={
                          c.dropped > 0
                            ? "text-warning tabular-nums"
                            : "tabular-nums"
                        }
                      >
                        {number.format(c.dropped)}
                      </span>
                    ),
                    actions: deployable ? (
                      <ActionForm
                        action={kickRealtimeConnection.bind(
                          null,
                          tenant,
                          id,
                          environment,
                          c.id
                        )}
                        submit={t("appRealtime.kick")}
                        confirm={t("appRealtime.kickConfirm", {
                          subject: c.subject ?? t("appRealtime.anonymous"),
                        })}
                        success={t("appRealtime.kicked")}
                        icon={<UnplugIcon />}
                        variant="destructive"
                      />
                    ) : null,
                  },
                }))}
              />
            </SectionCard>
          )}
          {deployable && (
            <>
              <ActionForm
                action={applyRealtime.bind(null, tenant, id, environment)}
                title={t("appRealtime.apply")}
                description={t("appRealtime.applyHint")}
                hint={t("appRealtime.applyFooter")}
                submit={
                  <>
                    <RefreshCwIcon data-icon="inline-start" />
                    {t("appRealtime.applySubmit")}
                  </>
                }
                confirm={t("appRealtime.applyConfirm")}
                confirmLabel={t("appRealtime.applyConfirmLabel")}
                success={false}
                variant="outline"
              />
              <ActionForm
                action={rotateRealtimeKey.bind(null, tenant, id, environment)}
                title={t("appRealtime.rotate")}
                description={t("appRealtime.rotateHint")}
                submit={
                  <>
                    <KeyRoundIcon data-icon="inline-start" />
                    {t("appRealtime.rotateSubmit")}
                  </>
                }
                confirm={t("appRealtime.rotateConfirm")}
                success={t("appRealtime.rotated")}
                variant="outline"
              />
              <ActionForm
                action={revokeRealtimeTokens.bind(
                  null,
                  tenant,
                  id,
                  environment
                )}
                title={t("appRealtime.revoke")}
                description={t("appRealtime.revokeHint")}
                submit={
                  <>
                    <ShieldOffIcon data-icon="inline-start" />
                    {t("appRealtime.revokeSubmit")}
                  </>
                }
                confirm={t("appRealtime.revokeConfirm")}
                success={t("appRealtime.revoked")}
                variant="destructive"
                danger
              />
            </>
          )}
        </>
      )}
    </>
  )
}
