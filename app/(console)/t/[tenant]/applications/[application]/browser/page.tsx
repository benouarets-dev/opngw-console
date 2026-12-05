import {
  ArrowLeftIcon,
  EyeIcon,
  MonitorPlayIcon,
  MousePointerClickIcon,
  XIcon,
} from "lucide-react"
import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { DataTable } from "@/components/app/data-table"
import { SectionCard } from "@/components/app/section-card"
import { BrowserLiveView } from "@/components/opngw/browser-live-view"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { ApiError, control, errorMessage } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type {
  Application,
  BrowserLiveUrl,
  BrowserSessionsView,
} from "@/lib/types"

import { closeSession } from "./actions"
import { sessionsApi, sessionsPage } from "./paths"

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
      ? `${t("appBrowser.title")} · ${app.name}`
      : t("appBrowser.title"),
  }
}

/** `wss://<console host>` of this request: the proxy in front passes `/api/v1` upgrades on. */
async function socketOrigin(): Promise<string> {
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost"
  const proto = h.get("x-forwarded-proto") ?? "http"
  return `${proto === "https" ? "wss" : "ws"}://${host}`
}

/**
 * Browser sessions of an application environment (ADR-0130 Live View): the open sessions the
 * runners report with their pages, the history and the tenant's limits; a session can be closed,
 * watched or controlled in the Live View panel (a signed URL the control plane issues for the
 * signed-in user, so the browser never carries the console's session to the API).
 */
export default async function BrowserSessionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{ env?: string; view?: string; mode?: string }>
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
  let data: BrowserSessionsView | null = null
  let problem: string | null = null
  if (environment) {
    try {
      data = await control<BrowserSessionsView>(
        sessionsApi(tenant, id, environment)
      )
    } catch (error) {
      problem = t("appBrowser.unavailable", { error: errorMessage(error) })
    }
  }
  const mode = query.mode === "interactive" ? "interactive" : "view"
  let live: { url: string } | { gone: true } | { error: string } | null = null
  if (environment && query.view) {
    try {
      const minted = await control<BrowserLiveUrl>(
        `${sessionsApi(tenant, id, environment)}/${encodeURIComponent(query.view)}/live_url`,
        { method: "POST", body: { mode } }
      )
      live = { url: `${await socketOrigin()}${minted.webSocketPath}` }
    } catch (error) {
      live =
        error instanceof ApiError && error.status === 404
          ? { gone: true }
          : { error: errorMessage(error) }
    }
  }

  const number = new Intl.NumberFormat(locale)
  const time = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const seconds = (ms: number) =>
    new Intl.NumberFormat(locale, {
      style: "unit",
      unit: "second",
      unitDisplay: "narrow",
      maximumFractionDigits: 0,
    }).format(ms / 1000)
  const limits = data?.limits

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
        title={t("appBrowser.title")}
        description={t("appBrowser.hint")}
        meta={
          environment ? (
            <span>
              {t("apps.environment")}: {environment}
            </span>
          ) : undefined
        }
      />
      {app.environments.length > 1 && (
        <form method="get" className="flex flex-wrap items-center gap-2">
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
            {t("appBrowser.show")}
          </Button>
        </form>
      )}
      {!environment ? (
        <EmptyState
          title={t("appBrowser.noEnvironment")}
          description={t("appBrowser.noEnvironmentHint")}
          icon={MonitorPlayIcon}
        />
      ) : problem || !data ? (
        <Alert>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : (
        <>
          {live && query.view && (
            <SectionCard
              title={t("appBrowser.live")}
              description={t("appBrowser.liveHint")}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href={sessionsPage(tenant, id, environment)} />}
                >
                  <XIcon data-icon="inline-start" />
                  {t("appBrowser.stopWatching")}
                </Button>
              }
            >
              {"url" in live ? (
                <BrowserLiveView key={live.url} url={live.url} mode={mode} />
              ) : (
                <Alert>
                  <AlertDescription>
                    {"gone" in live ? t("appBrowser.liveGone") : live.error}
                  </AlertDescription>
                </Alert>
              )}
            </SectionCard>
          )}
          <SectionCard
            title={t("appBrowser.sessions")}
            description={t("appBrowser.sessionsHint")}
            flush
          >
            <DataTable
              bare
              id="browser-sessions"
              columns={[
                { id: "session", header: t("appBrowser.session") },
                { id: "page", header: t("appBrowser.page") },
                { id: "started", header: t("appBrowser.started") },
                { id: "connection", header: t("appBrowser.connection") },
                {
                  id: "viewers",
                  header: t("appBrowser.viewers"),
                  align: "right",
                },
                { id: "actions", header: "", align: "right", className: "w-0" },
              ]}
              empty={t("appBrowser.empty")}
              emptyIcon={MonitorPlayIcon}
              emptyDescription={t("appBrowser.emptyHint")}
              rows={data.sessions.map((s) => {
                const page = s.targets[0]
                return {
                  id: s.sessionId,
                  cells: {
                    session: (
                      <code className="font-mono text-xs">{s.sessionId}</code>
                    ),
                    page: page ? (
                      <span className="flex max-w-80 flex-col">
                        <span className="truncate">
                          {page.title || page.url}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {page.url}
                        </span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {t("appBrowser.noPage")}
                      </span>
                    ),
                    started: (
                      <span className="whitespace-nowrap">
                        {time.format(s.startTime)}
                      </span>
                    ),
                    connection: s.connectionId
                      ? t("appBrowser.connected")
                      : t("appBrowser.idle"),
                    viewers: (
                      <span className="tabular-nums">
                        {number.format(s.viewers)}
                      </span>
                    ),
                    actions: (
                      <span className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          nativeButton={false}
                          render={
                            <Link
                              href={sessionsPage(tenant, id, environment, {
                                view: s.sessionId,
                              })}
                            />
                          }
                        >
                          <EyeIcon data-icon="inline-start" />
                          {t("appBrowser.watch")}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          nativeButton={false}
                          render={
                            <Link
                              href={sessionsPage(tenant, id, environment, {
                                view: s.sessionId,
                                mode: "interactive",
                              })}
                            />
                          }
                        >
                          <MousePointerClickIcon data-icon="inline-start" />
                          {t("appBrowser.control")}
                        </Button>
                        <ActionForm
                          action={closeSession.bind(
                            null,
                            tenant,
                            id,
                            environment,
                            s.sessionId
                          )}
                          submit={
                            <>
                              <XIcon data-icon="inline-start" />
                              {t("appBrowser.close")}
                            </>
                          }
                          confirm={t("appBrowser.closeConfirm", {
                            session: s.sessionId,
                          })}
                          confirmLabel={t("appBrowser.close")}
                          success={t("appBrowser.closed")}
                          variant="destructive"
                        />
                      </span>
                    ),
                  },
                }
              })}
            />
          </SectionCard>
          <SectionCard
            title={t("appBrowser.history")}
            description={t("appBrowser.historyHint")}
            flush
          >
            <DataTable
              bare
              id="browser-history"
              columns={[
                { id: "session", header: t("appBrowser.session") },
                { id: "ended", header: t("appBrowser.ended") },
                {
                  id: "duration",
                  header: t("appBrowser.duration"),
                  align: "right",
                },
                { id: "reason", header: t("appBrowser.reason") },
              ]}
              empty={t("appBrowser.historyEmpty")}
              rows={data.history.map((h) => ({
                id: `${h.sessionId}-${h.endTime}`,
                cells: {
                  session: (
                    <code className="font-mono text-xs">{h.sessionId}</code>
                  ),
                  ended: (
                    <span className="whitespace-nowrap">
                      {time.format(h.endTime)}
                    </span>
                  ),
                  duration: (
                    <span className="tabular-nums">
                      {seconds(h.endTime - h.startTime)}
                    </span>
                  ),
                  reason: h.closeReasonText,
                },
              }))}
            />
          </SectionCard>
          {limits && (
            <SectionCard
              title={t("appBrowser.limits")}
              href={`/t/${tenant}/browser`}
            >
              <p className="text-sm text-muted-foreground">
                {t("appBrowser.limitsSummary", {
                  concurrent: number.format(limits.max_concurrent_sessions),
                  perMinute: number.format(limits.new_sessions_per_minute),
                  keepAlive: number.format(limits.max_keep_alive_ms / 1000),
                  quick: number.format(limits.quick_actions_per_minute),
                })}
              </p>
            </SectionCard>
          )}
        </>
      )}
    </>
  )
}
