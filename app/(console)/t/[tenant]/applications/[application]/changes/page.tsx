import {
  ActivityIcon,
  AlertCircleIcon,
  ArrowLeftIcon,
  DatabaseIcon,
  RadioTowerIcon,
  WebhookIcon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { LiveChanges } from "@/components/apps/live-changes"
import { Code } from "@/components/app/code"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { ApiError, control, errorMessage } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { Application, ChangeStream } from "@/lib/types"

import {
  EnvironmentForm,
  MANIFEST_EXAMPLE,
  retention,
  StreamBadge,
} from "./parts"
import { changesApi, changesPage, realtimePage, webhooksPage } from "./paths"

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
      ? `${t("appChanges.title")} · ${app.name}`
      : t("appChanges.title"),
  }
}

/**
 * Database changes of an application environment (opngw ADR-0128): the change streams of its
 * SQLite and PostgreSQL resources with the state of their last pass, and a live tail of the
 * chosen stream from its head on (filters by table and operation, pause and resume).
 */
export default async function ChangesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{ env?: string; resource?: string }>
}) {
  const [{ tenant, application: id }, query] = await Promise.all([
    params,
    searchParams,
  ])
  await getTenant(tenant)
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
  const stream =
    streams?.find((s) => s.resource === query.resource) ?? streams?.[0] ?? null
  const number = new Intl.NumberFormat(locale)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const at = (value: string | null) =>
    value ? time.format(new Date(value)) : "–"
  const tail =
    environment && stream
      ? `/t/${tenant}/applications/${id}/changes/stream?${new URLSearchParams({
          environment,
          resource: stream.resource,
          after: stream.head ?? "",
        })}`
      : null

  return (
    <>
      <Link
        href={`/t/${tenant}/applications/${id}`}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        {app.name}
      </Link>
      <PageHeader
        title={t("appChanges.title")}
        description={t("appChanges.hint")}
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
              render={<Link href={realtimePage(tenant, id, environment)} />}
            >
              <RadioTowerIcon data-icon="inline-start" />
              {t("appRealtime.title")}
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
      {environment && (
        <EnvironmentForm
          app={app}
          environment={environment}
          streams={streams ?? undefined}
          resource={stream?.resource}
        />
      )}
      {!environment ? (
        <EmptyState
          title={t("appChanges.noEnvironment")}
          description={t("appChanges.noEnvironmentHint")}
          icon={ActivityIcon}
        />
      ) : problem || !streams ? (
        <Alert>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : !stream ? (
        <>
          <EmptyState
            title={t("appChanges.empty")}
            description={t("appChanges.emptyHint")}
            icon={ActivityIcon}
          />
          <Code language="yaml" title="opngw.yaml" value={MANIFEST_EXAMPLE} />
        </>
      ) : (
        <>
          {stream.status === "error" && stream.error && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertDescription>{stream.error}</AlertDescription>
            </Alert>
          )}
          {stream.status === "reset" && (
            <Alert>
              <AlertCircleIcon />
              <AlertDescription>
                {t("appChanges.resetHint", { at: at(stream.reset_at) })}
              </AlertDescription>
            </Alert>
          )}
          <DetailList
            title={stream.resource}
            description={t("appChanges.streamHint")}
            action={<StreamBadge stream={stream} />}
            columns={3}
            items={[
              { label: t("appChanges.engine"), value: stream.engine },
              {
                label: t("appChanges.tables"),
                value:
                  stream.tables.length > 0
                    ? stream.tables.join(", ")
                    : t("appChanges.allTables"),
              },
              {
                label: t("appChanges.retention"),
                value: retention(stream.retention_seconds),
              },
              {
                label: t("appChanges.pending"),
                value: number.format(stream.pending),
              },
              {
                label: t("appChanges.oldest"),
                value: at(stream.oldest_pending_at),
              },
              {
                label: t("appChanges.head"),
                value: (
                  <span className="font-mono text-xs">
                    {stream.head ?? "–"}
                  </span>
                ),
              },
              {
                label: t("appChanges.updated"),
                value: at(stream.updated_at),
              },
              {
                label: t("appWebhooks.title"),
                value: (
                  <Link
                    href={webhooksPage(tenant, id, environment)}
                    className="underline-offset-4 hover:underline"
                  >
                    {number.format(stream.webhooks.length)}
                  </Link>
                ),
              },
              {
                label: t("appRealtime.title"),
                value: (
                  <Link
                    href={realtimePage(tenant, id, environment)}
                    className="underline-offset-4 hover:underline"
                  >
                    {stream.realtime
                      ? t("appRealtime.counts", {
                          connections: number.format(
                            stream.realtime.connections
                          ),
                          subscriptions: number.format(
                            stream.realtime.subscriptions
                          ),
                        })
                      : t("appRealtime.off")}
                  </Link>
                ),
              },
            ]}
          />
          <SectionCard
            title={t("appChanges.tail")}
            description={t("appChanges.tailHint")}
          >
            {tail && (
              <LiveChanges key={tail} url={tail} tables={stream.tables} />
            )}
          </SectionCard>
          {streams.length > 1 && (
            <SectionCard title={t("appChanges.streams")} flush>
              <DataTable
                bare
                id="change-streams"
                empty={t("appChanges.empty")}
                columns={[
                  { id: "resource", header: t("appChanges.stream") },
                  { id: "engine", header: t("appChanges.engine") },
                  { id: "status", header: t("common.status") },
                  {
                    id: "pending",
                    header: t("appChanges.pending"),
                    align: "right",
                  },
                ]}
                rows={streams.map((s) => ({
                  id: s.resource,
                  cells: {
                    resource: (
                      <NameCell
                        icon={DatabaseIcon}
                        href={changesPage(tenant, id, environment, s.resource)}
                      >
                        {s.resource}
                      </NameCell>
                    ),
                    engine: s.engine,
                    status: <StreamBadge stream={s} />,
                    pending: (
                      <span className="tabular-nums">
                        {number.format(s.pending)}
                      </span>
                    ),
                  },
                }))}
              />
            </SectionCard>
          )}
        </>
      )}
    </>
  )
}
