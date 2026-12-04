import {
  ArrowLeftIcon,
  EraserIcon,
  InboxIcon,
  ListOrderedIcon,
  SendIcon,
  Undo2Icon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { CursorPager } from "@/components/app/pager"
import { Code } from "@/components/app/code"
import { CreateDialog } from "@/components/app/create-dialog"
import { DataTable } from "@/components/app/data-table"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { MetricCell } from "@/components/opngw/metric-cell"
import { MetricStrip } from "@/components/opngw/metric-strip"
import { PageHeader } from "@/components/opngw/page-header"
import { StatusBadge } from "@/components/opngw/status-badge"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { formatBytes } from "@/lib/bytes"
import { ApiError, control, errorMessage } from "@/lib/control"
import type { Translate } from "@/lib/i18n"
import { getLocale, getT } from "@/lib/i18n/server"
import { now } from "@/lib/logs"
import { canDeploy, getTenant } from "@/lib/session"
import type {
  Application,
  QueueDelivery,
  QueueMessage,
  QueueView,
} from "@/lib/types"

import { purgeQueue, redriveQueue, sendMessage } from "../../actions"
import { queuePage, queuesApi, queuesPage, seconds } from "../../paths"
import { DeliveryBadge, deadLetterOf, QueueBadge } from "../../queue-status"
import { SelectAll } from "../../select-all"

type Params = {
  tenant: string
  application: string
  environment: string
  queue: string
}

/** Messages and deliveries per page (the API allows 1–100). */
const LIMIT = 50

/**
 * URL state: the cursor and trail (earlier cursors) of the messages (`mc`, `mt`) and of the
 * deliveries (`dc`, `dt`), and a redrive's outcome (`moved`, `from`, `to`).
 */
type Query = {
  mc?: string
  mt?: string
  dc?: string
  dt?: string
  moved?: string
  from?: string
  to?: string
}

const trailOf = (value: string | undefined) =>
  (value ?? "").split(",").filter(Boolean)

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>
}): Promise<Metadata> {
  const { queue } = await params
  return { title: decodeURIComponent(queue) }
}

const pretty = (value: unknown) => JSON.stringify(value, null, 2) ?? "null"

/**
 * One queue of an application environment (ADR-0090): its counts and consumer settings, its
 * messages in send order without leasing them and its delivered batches with their failures, both
 * a page at a time (cursors in the URL), and sending or purging with config:deploy. A dead-letter
 * queue is a queue like any other; its page names the queues that send their dead messages to it
 * and moves all or the checked messages back to one of them (redrive).
 */
export default async function QueuePage({
  params,
  searchParams,
}: {
  params: Promise<Params>
  searchParams: Promise<Query>
}) {
  const [p, query] = await Promise.all([params, searchParams])
  const { tenant, application: id } = p
  const environment = decodeURIComponent(p.environment)
  const name = decodeURIComponent(p.queue)
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const base = `${queuesApi(tenant, id, environment)}/${encodeURIComponent(name)}`
  const state = {
    mc: query.mc || undefined,
    mt: query.mt || undefined,
    dc: query.dc || undefined,
    dt: query.dt || undefined,
  }
  const page = (search: { cursor?: string }) =>
    `?${new URLSearchParams({
      limit: String(LIMIT),
      ...(search.cursor ? { cursor: search.cursor } : {}),
    })}`
  let app: Application
  let queue: QueueView
  let queues: QueueView[]
  try {
    ;[app, queue, queues] = await Promise.all([
      control<Application>(`/tenants/${tenant}/applications/${id}`),
      control<QueueView>(base),
      // Only for the dead-letter links between the queues.
      control<{ queues: QueueView[] }>(queuesApi(tenant, id, environment))
        .then((r) => r.queues)
        .catch(() => [] as QueueView[]),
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
  const [messages, deliveries] = await Promise.all([
    control<{ messages: QueueMessage[]; cursor: string | null }>(
      `${base}/messages${page({ cursor: state.mc })}`
    )
      .then((r) => ({ list: r.messages, next: r.cursor, error: null }))
      .catch((error: unknown) => ({
        list: [] as QueueMessage[],
        next: null,
        error: errorMessage(error),
      })),
    control<{ deliveries: QueueDelivery[]; cursor: string | null }>(
      `${base}/deliveries${page({ cursor: state.dc })}`
    )
      .then((r) => ({ list: r.deliveries, next: r.cursor, error: null }))
      .catch((error: unknown) => ({
        list: [] as QueueDelivery[],
        next: null,
        error: errorMessage(error),
      })),
  ])

  const deployable = canDeploy(entry)
  const sources = deadLetterOf(queues, name)
  const consumer = queue.consumer
  const deadLetter = consumer?.dead_letter
    ? (queues.find((q) => q.name === consumer.dead_letter) ?? null)
    : null
  // Checked messages of this dead-letter queue go back to one of its queues.
  const selectable = deployable && sources.length > 0
  const here = (change: Record<string, string | undefined>) =>
    queuePage(tenant, id, environment, name, { ...state, ...change })
  const cursorPager = (list: "m" | "d", next: string | null, shown: number) => {
    const cursor = state[`${list}c`]
    const trail = trailOf(state[`${list}t`])
    if (!cursor && !next) return undefined
    const number = trail.length + (cursor ? 2 : 1)
    const from = (number - 1) * LIMIT + 1
    return (
      <CursorPager
        href={(c, nextTrail) =>
          here({
            [`${list}c`]: c,
            [`${list}t`]:
              nextTrail.length > 0 ? nextTrail.join(",") : undefined,
          })
        }
        cursor={cursor}
        trail={trail}
        next={next}
        range={t("appQueues.range", {
          page: String(number),
          from: String(shown > 0 ? from : 0),
          to: String(from + shown - 1),
        })}
      />
    )
  }
  const at = now()
  const count = new Intl.NumberFormat(locale)
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })
  const ms = new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "millisecond",
    unitDisplay: "narrow",
    maximumFractionDigits: 0,
  })
  const queueLink = (other: string) => (
    <Link
      key={other}
      href={queuePage(tenant, id, environment, other)}
      className="font-mono text-xs underline-offset-4 hover:underline"
    >
      {other}
    </Link>
  )

  // The messages of the page; with `select` a checkbox per message for a redrive.
  const messagesTable = (select: boolean) => (
    <DataTable
      bare
      id={select ? "queue-messages-select" : "queue-messages"}
      footer={cursorPager("m", messages.next, messages.list.length)}
      columns={[
        ...(select
          ? [{ id: "select", header: "", className: "w-0" } as const]
          : []),
        { id: "id", header: "ID" },
        { id: "sent", header: t("appQueues.sentAt") },
        { id: "state", header: t("apps.status") },
        {
          id: "attempts",
          header: t("appQueues.attempts"),
          align: "right",
        },
        { id: "body", header: t("appQueues.body") },
      ]}
      empty={t("appQueues.noMessages")}
      emptyIcon={InboxIcon}
      rows={messages.list.map((m) => ({
        id: m.id,
        cells: {
          select: (
            <input
              type="checkbox"
              name="ids"
              value={m.id}
              aria-label={t("appQueues.selectMessage", { id: m.id })}
              className="size-4 accent-primary"
            />
          ),
          id: (
            <code
              className="font-mono text-xs text-muted-foreground"
              title={m.id}
            >
              {m.id.slice(0, 12)}
            </code>
          ),
          sent: (
            <span className="whitespace-nowrap text-muted-foreground">
              {dateTime.format(new Date(m.timestamp))}
            </span>
          ),
          state: <MessageBadge t={t} message={m} at={at} />,
          attempts: <span className="tabular-nums">{m.attempts}</span>,
          body: (
            <MessageBody
              t={t}
              message={m}
              visible={
                m.visible_at !== null && m.visible_at > at
                  ? dateTime.format(new Date(m.visible_at))
                  : null
              }
            />
          ),
        },
      }))}
    />
  )

  return (
    <>
      <Link
        href={queuesPage(tenant, id, environment)}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        {t("appQueues.back", { application: app.name })}
      </Link>
      <PageHeader
        title={name}
        badge={
          <QueueBadge t={t} queue={queue} deadLetter={sources.length > 0} />
        }
        meta={
          <>
            <span>
              {t("apps.environment")}: {environment}
            </span>
            {consumer && (
              <span>
                {t("appQueues.consumer")}: {consumer.component}
              </span>
            )}
            {sources.length > 0 && (
              <span className="inline-flex items-center gap-1">
                {t("appQueues.dlqOfLabel")}: {sources.map((s) => queueLink(s))}
              </span>
            )}
          </>
        }
      >
        {deployable && (
          <>
            <CreateDialog
              trigger={t("appQueues.send")}
              title={t("appQueues.send")}
              description={t("appQueues.sendHint", { queue: name })}
              action={sendMessage.bind(null, tenant, id, environment, name)}
              submit={t("appQueues.send")}
              icon={<SendIcon data-icon="inline-start" />}
              variant="outline"
              labels={{ saved: t("appQueues.sent") }}
            >
              <SelectField
                name="content_type"
                label={t("appQueues.contentType")}
                defaultValue="json"
                options={[
                  { value: "json", label: t("appQueues.type.json") },
                  { value: "text", label: t("appQueues.type.text") },
                  { value: "bytes", label: t("appQueues.type.bytes") },
                ]}
              />
              <TextAreaField
                name="body"
                label={t("appQueues.body")}
                description={t("appQueues.bodyHint")}
                defaultValue="{}"
                rows={8}
                className="font-mono text-xs"
              />
              <TextField
                name="delay"
                type="number"
                min={0}
                max={43200}
                label={t("appQueues.delay")}
                description={t("appQueues.delayHint")}
              />
            </CreateDialog>
            {consumer?.dead_letter &&
              (deadLetter === null || deadLetter.total > 0) && (
                <ActionForm
                  action={redriveQueue.bind(
                    null,
                    tenant,
                    id,
                    environment,
                    [name],
                    consumer.dead_letter,
                    name
                  )}
                  submit={
                    <>
                      <Undo2Icon data-icon="inline-start" />
                      {t("appQueues.redrive")}
                    </>
                  }
                  confirm={t("appQueues.redriveConfirm", {
                    queue: name,
                    deadLetter: consumer.dead_letter,
                    count: deadLetter
                      ? count.format(deadLetter.total)
                      : t("appQueues.redriveAll"),
                  })}
                  confirmLabel={t("appQueues.redrive")}
                  variant="outline"
                >
                  <input type="hidden" name="mode" value="all" />
                </ActionForm>
              )}
            {sources.length === 1 && queue.total > 0 && (
              <ActionForm
                action={redriveQueue.bind(
                  null,
                  tenant,
                  id,
                  environment,
                  sources,
                  name,
                  name
                )}
                submit={
                  <>
                    <Undo2Icon data-icon="inline-start" />
                    {t("appQueues.redriveTo", { queue: sources[0] })}
                  </>
                }
                confirm={t("appQueues.redriveConfirm", {
                  queue: sources[0],
                  deadLetter: name,
                  count: count.format(queue.total),
                })}
                confirmLabel={t("appQueues.redrive")}
                variant="outline"
              >
                <input type="hidden" name="mode" value="all" />
              </ActionForm>
            )}
            <ActionForm
              action={purgeQueue.bind(null, tenant, id, environment, name)}
              submit={
                <>
                  <EraserIcon data-icon="inline-start" />
                  {t("appQueues.purge")}
                </>
              }
              confirm={t("appQueues.purgeConfirm", {
                queue: name,
                count: count.format(queue.total),
              })}
              confirmLabel={t("appQueues.purge")}
              success={t("appQueues.purged")}
              variant="destructive"
            />
          </>
        )}
      </PageHeader>
      {query.moved !== undefined && query.to && query.from && (
        <Alert>
          <Undo2Icon />
          <AlertDescription>
            {t("appQueues.redriven", {
              count: count.format(Number(query.moved) || 0),
              from: query.from,
              to: query.to,
            })}
          </AlertDescription>
        </Alert>
      )}
      <MetricStrip title={t("appQueues.depth")}>
        <MetricCell
          label={t("appQueues.ready")}
          value={count.format(queue.ready)}
          tone={queue.ready > 0 && !consumer ? "warning" : "default"}
        />
        <MetricCell
          label={t("appQueues.delayed")}
          value={count.format(queue.delayed)}
        />
        <MetricCell
          label={t("appQueues.inFlight")}
          value={count.format(queue.in_flight)}
        />
        <MetricCell
          label={t("appQueues.total")}
          value={count.format(queue.total)}
          hint={formatBytes(locale, queue.bytes)}
        />
        <MetricCell
          label={t("appQueues.deadLettered")}
          value={count.format(queue.dead_lettered)}
          tone={queue.dead_lettered > 0 ? "warning" : "default"}
          hint={t("appQueues.recordedHint")}
        />
        <MetricCell
          label={t("appQueues.failures")}
          value={count.format(queue.failed_deliveries)}
          tone={queue.failed_deliveries > 0 ? "danger" : "default"}
          hint={t("appQueues.recordedHint")}
        />
      </MetricStrip>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <SectionCard
            title={t("appQueues.messages")}
            description={
              selectable
                ? t("appQueues.messagesRedriveHint", { count: LIMIT })
                : t("appQueues.messagesHint", { count: LIMIT })
            }
            flush
          >
            {messages.error ? (
              <Alert variant="destructive" className="m-4 w-auto">
                <AlertDescription>
                  {t("appQueues.unavailable", { error: messages.error })}
                </AlertDescription>
              </Alert>
            ) : selectable && messages.list.length > 0 ? (
              <ActionForm
                action={redriveQueue.bind(
                  null,
                  tenant,
                  id,
                  environment,
                  sources,
                  name,
                  name
                )}
                submit={
                  <>
                    <Undo2Icon data-icon="inline-start" />
                    {sources.length === 1
                      ? t("appQueues.redriveSelectedTo", { queue: sources[0] })
                      : t("appQueues.redriveSelected")}
                  </>
                }
                variant="outline"
                className="gap-0 pb-4 [&>[data-slot=alert]]:mx-4 [&>[data-slot=alert]]:mt-4 [&>[data-slot=alert]]:w-auto [&>button]:mx-4 [&>button]:mt-4 [&>button]:self-start"
              >
                <input type="hidden" name="mode" value="selected" />
                <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2">
                  <SelectAll label={t("appQueues.selectPage")} />
                  {sources.length > 1 && (
                    <NativeSelect
                      name="target"
                      size="sm"
                      defaultValue={sources[0]}
                      aria-label={t("appQueues.redriveTarget")}
                    >
                      {sources.map((s) => (
                        <NativeSelectOption key={s} value={s}>
                          {t("appQueues.redriveToOption", { queue: s })}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  )}
                </div>
                {messagesTable(true)}
              </ActionForm>
            ) : (
              messagesTable(false)
            )}
          </SectionCard>
          <SectionCard
            title={t("appQueues.deliveries")}
            description={t("appQueues.deliveriesHint", { count: LIMIT })}
            flush
          >
            {deliveries.error ? (
              <Alert variant="destructive" className="m-4 w-auto">
                <AlertDescription>
                  {t("appQueues.unavailable", { error: deliveries.error })}
                </AlertDescription>
              </Alert>
            ) : (
              <DataTable
                bare
                id="queue-deliveries"
                footer={cursorPager(
                  "d",
                  deliveries.next,
                  deliveries.list.length
                )}
                columns={[
                  { id: "started", header: t("appQueues.startedAt") },
                  { id: "status", header: t("apps.status") },
                  { id: "component", header: t("appQueues.consumer") },
                  {
                    id: "messages",
                    header: t("appQueues.batch"),
                    align: "right",
                  },
                  {
                    id: "acked",
                    header: t("appQueues.acked"),
                    align: "right",
                  },
                  {
                    id: "retried",
                    header: t("appQueues.retried"),
                    align: "right",
                  },
                  {
                    id: "dead",
                    header: t("appQueues.dead"),
                    align: "right",
                  },
                  {
                    id: "duration",
                    header: t("appQueues.duration"),
                    align: "right",
                  },
                  { id: "error", header: t("appQueues.error") },
                ]}
                empty={
                  consumer
                    ? t("appQueues.noDeliveries")
                    : t("appQueues.noDeliveriesPull")
                }
                emptyIcon={ListOrderedIcon}
                rows={deliveries.list.map((d, i) => ({
                  id: `${d.started_at}|${i}`,
                  cells: {
                    started: (
                      <span className="whitespace-nowrap text-muted-foreground">
                        {dateTime.format(new Date(d.started_at))}
                      </span>
                    ),
                    status: <DeliveryBadge t={t} delivery={d} />,
                    component: (
                      <code className="font-mono text-xs">{d.component}</code>
                    ),
                    messages: (
                      <span className="tabular-nums">{d.messages}</span>
                    ),
                    acked: <span className="tabular-nums">{d.acked}</span>,
                    retried: (
                      <span
                        className={
                          d.retried > 0
                            ? "text-warning tabular-nums"
                            : "text-muted-foreground tabular-nums"
                        }
                      >
                        {d.retried}
                      </span>
                    ),
                    dead: (
                      <span
                        className={
                          d.dead_lettered > 0
                            ? "text-destructive tabular-nums"
                            : "text-muted-foreground tabular-nums"
                        }
                      >
                        {d.dead_lettered}
                      </span>
                    ),
                    duration: (
                      <span className="text-muted-foreground tabular-nums">
                        {ms.format(d.duration_ms)}
                      </span>
                    ),
                    error: d.error ? (
                      <span className="block max-w-sm text-xs whitespace-pre-wrap text-destructive">
                        {d.error}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">–</span>
                    ),
                  },
                }))}
              />
            )}
          </SectionCard>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <DetailList
            title={t("appQueues.consumer")}
            description={consumer ? undefined : t("appQueues.noConsumerHint")}
            rows
            items={
              consumer
                ? [
                    {
                      label: t("appQueues.component"),
                      value: (
                        <code className="font-mono text-xs">
                          {consumer.component}
                        </code>
                      ),
                    },
                    {
                      label: t("appQueues.batchSize"),
                      value: consumer.batch_size,
                    },
                    {
                      label: t("appQueues.maxWait"),
                      value: ms.format(consumer.max_wait_ms),
                    },
                    {
                      label: t("appQueues.concurrency"),
                      value: consumer.concurrency,
                    },
                    { label: t("appQueues.retries"), value: consumer.retries },
                    {
                      label: t("appQueues.retryDelay"),
                      value: seconds(locale, consumer.retry_delay_seconds),
                    },
                    {
                      label: t("appQueues.deadLetterQueue"),
                      value: consumer.dead_letter ? (
                        <span className="inline-flex items-center gap-2">
                          {queueLink(consumer.dead_letter)}
                          {deadLetter && (
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {t("appQueues.deadLetterCount", {
                                count: count.format(deadLetter.total),
                              })}
                            </span>
                          )}
                        </span>
                      ) : (
                        t("appQueues.dropped")
                      ),
                    },
                  ]
                : []
            }
          />
          <DetailList
            title={t("appQueues.settings")}
            rows
            items={[
              {
                label: t("appQueues.deliveryDelay"),
                value: seconds(locale, queue.delivery_delay_seconds),
              },
              {
                label: t("appQueues.retention"),
                value: seconds(locale, queue.retention_seconds),
              },
              {
                label: t("appQueues.oldest"),
                value: queue.oldest_at
                  ? dateTime.format(new Date(queue.oldest_at))
                  : "–",
              },
              ...(sources.length > 0
                ? [
                    {
                      label: t("appQueues.dlqOfLabel"),
                      value: (
                        <span className="flex flex-wrap justify-end gap-2">
                          {sources.map((s) => queueLink(s))}
                        </span>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </div>
    </>
  )
}

/** Ready, delayed or in a batch being delivered. */
function MessageBadge({
  t,
  message,
  at,
}: {
  t: Translate
  message: QueueMessage
  at: number
}) {
  if (message.in_flight) {
    return (
      <StatusBadge tone="info" pulse>
        {t("appQueues.message.inFlight")}
      </StatusBadge>
    )
  }
  if (message.visible_at !== null && message.visible_at > at) {
    return (
      <StatusBadge tone="neutral">{t("appQueues.message.delayed")}</StatusBadge>
    )
  }
  return (
    <StatusBadge tone={message.attempts > 0 ? "warning" : "success"}>
      {message.attempts > 0
        ? t("appQueues.message.retrying")
        : t("appQueues.message.ready")}
    </StatusBadge>
  )
}

/** A message's body behind a toggle: pretty JSON, the text, or base64 bytes. */
function MessageBody({
  t,
  message,
  visible,
}: {
  t: Translate
  message: QueueMessage
  /** When a delayed message becomes visible. */
  visible: string | null
}) {
  const value =
    message.content_type === "json"
      ? pretty(message.body)
      : String(message.body ?? "")
  const preview = value.replace(/\s+/g, " ").slice(0, 60)
  return (
    <details className="max-w-md [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
        <StatusBadge tone="neutral">
          {t(`appQueues.type.${message.content_type}`)}
        </StatusBadge>
        <code className="truncate font-mono">{preview}</code>
      </summary>
      <Code
        value={value}
        language={message.content_type === "json" ? "json" : "plain"}
        size="sm"
        wrap
        className="mt-2"
        contentClassName="max-h-64"
      />
      {visible && (
        <p className="mt-1 text-xs text-muted-foreground">
          {t("appQueues.visibleAt", { at: visible })}
        </p>
      )}
    </details>
  )
}
