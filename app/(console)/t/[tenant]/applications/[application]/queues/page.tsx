import { ArrowLeftIcon, ListOrderedIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { formatBytes } from "@/lib/bytes"
import { ApiError, control, errorMessage } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { now } from "@/lib/logs"
import { getTenant } from "@/lib/session"
import type { Application, QueueView } from "@/lib/types"

import { queuePage, queuesApi } from "./paths"
import { deadLetterOf, QueueBadge } from "./queue-status"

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
    title: app ? `${t("appQueues.title")} · ${app.name}` : t("appQueues.title"),
  }
}

/**
 * The queues of an application environment (ADR-0090): backlog, delayed and in-flight messages,
 * dead letters and failed deliveries per queue, each linked to its messages and deliveries.
 */
export default async function QueuesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<{ env?: string }>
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
  let queues: QueueView[] = []
  let problem: string | null = null
  if (environment) {
    try {
      queues = (
        await control<{ queues: QueueView[] }>(
          queuesApi(tenant, id, environment)
        )
      ).queues
    } catch (error) {
      problem =
        error instanceof ApiError && error.status === 404
          ? t("appQueues.notDeployed", { environment })
          : t("appQueues.unavailable", { error: errorMessage(error) })
    }
  }
  const count = new Intl.NumberFormat(locale)
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  const at = now()
  const ago = (iso: string) => {
    const s = Math.round((Date.parse(iso) - at) / 1000)
    if (Math.abs(s) >= 86400)
      return relative.format(Math.round(s / 86400), "day")
    if (Math.abs(s) >= 3600)
      return relative.format(Math.round(s / 3600), "hour")
    if (Math.abs(s) >= 60) return relative.format(Math.round(s / 60), "minute")
    return relative.format(s, "second")
  }
  const number = (value: number, tone?: "danger") => (
    <span
      className={
        value === 0
          ? "text-muted-foreground tabular-nums"
          : tone === "danger"
            ? "text-destructive tabular-nums"
            : "tabular-nums"
      }
    >
      {count.format(value)}
    </span>
  )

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
        title={t("appQueues.title")}
        description={t("appQueues.hint")}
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
            {t("appQueues.show")}
          </Button>
        </form>
      )}
      {!environment ? (
        <EmptyState
          title={t("appQueues.noEnvironment")}
          description={t("appQueues.noEnvironmentHint")}
          icon={ListOrderedIcon}
        />
      ) : problem ? (
        <Alert>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : (
        <DataTable
          id="queues"
          columns={[
            { id: "name", header: t("common.name"), sortable: true },
            { id: "status", header: t("apps.status") },
            { id: "consumer", header: t("appQueues.consumer") },
            {
              id: "ready",
              header: t("appQueues.ready"),
              align: "right",
              sortable: true,
            },
            { id: "delayed", header: t("appQueues.delayed"), align: "right" },
            {
              id: "inFlight",
              header: t("appQueues.inFlight"),
              align: "right",
            },
            {
              id: "total",
              header: t("appQueues.total"),
              align: "right",
              sortable: true,
            },
            { id: "oldest", header: t("appQueues.oldest") },
            {
              id: "dead",
              header: t("appQueues.deadLettered"),
              align: "right",
            },
            {
              id: "failures",
              header: t("appQueues.failures"),
              align: "right",
            },
          ]}
          empty={t("appQueues.empty")}
          emptyIcon={ListOrderedIcon}
          emptyDescription={t("appQueues.emptyHint")}
          rows={queues.map((q) => {
            const sources = deadLetterOf(queues, q.name)
            return {
              id: q.name,
              sortValues: { name: q.name, ready: q.ready, total: q.total },
              cells: {
                name: (
                  <NameCell
                    icon={ListOrderedIcon}
                    href={queuePage(tenant, id, environment, q.name)}
                    extra={
                      sources.length > 0 ? (
                        <Badge variant="secondary" className="font-normal">
                          {t("appQueues.dlqOf", {
                            queues: sources.join(", "),
                          })}
                        </Badge>
                      ) : undefined
                    }
                  >
                    {q.name}
                  </NameCell>
                ),
                status: (
                  <QueueBadge t={t} queue={q} deadLetter={sources.length > 0} />
                ),
                consumer: q.consumer ? (
                  <span className="flex flex-col">
                    <code className="font-mono text-xs">
                      {q.consumer.component}
                    </code>
                    <span className="text-xs text-muted-foreground">
                      {t("appQueues.consumerSummary", {
                        batch: String(q.consumer.batch_size),
                        concurrency: String(q.consumer.concurrency),
                      })}
                    </span>
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    {t("appQueues.noConsumer")}
                  </span>
                ),
                ready: number(q.ready),
                delayed: number(q.delayed),
                inFlight: number(q.in_flight),
                total: (
                  <span className="flex flex-col items-end">
                    {number(q.total)}
                    <span className="text-xs text-muted-foreground">
                      {formatBytes(locale, q.bytes)}
                    </span>
                  </span>
                ),
                oldest: q.oldest_at ? (
                  <span className="whitespace-nowrap text-muted-foreground">
                    {ago(q.oldest_at)}
                  </span>
                ) : (
                  <span className="text-muted-foreground">–</span>
                ),
                dead: number(q.dead_lettered),
                failures: number(q.failed_deliveries, "danger"),
              },
            }
          })}
        />
      )}
    </>
  )
}
