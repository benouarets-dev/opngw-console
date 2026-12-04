import {
  ArrowLeftIcon,
  DownloadIcon,
  KeyRoundIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/app/action-form"
import { Code } from "@/components/app/code"
import { CreateDialog } from "@/components/app/create-dialog"
import { DataTable } from "@/components/app/data-table"
import { NameCell } from "@/components/app/name-cell"
import { SectionCard } from "@/components/app/section-card"
import { DetailList } from "@/components/opngw/detail-list"
import { EmptyState } from "@/components/opngw/empty-state"
import { PageHeader } from "@/components/opngw/page-header"
import { SearchField } from "@/components/opngw/search-field"
import { StatusBadge } from "@/components/opngw/status-badge"
import { SelectField, TextAreaField, TextField } from "@/components/page/fields"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { formatBytes } from "@/lib/bytes"
import { ApiError, control, errorMessage } from "@/lib/control"
import type { Translate } from "@/lib/i18n"
import { getLocale, getT } from "@/lib/i18n/server"
import { now } from "@/lib/logs"
import { canDeploy, getTenant } from "@/lib/session"
import type { Application, KvKeyPage, KvNamespace, KvValue } from "@/lib/types"

import { deleteValue, putValue } from "./actions"
import { CursorPager } from "@/components/app/pager"
import { kvApi, kvPage, valueApi } from "./paths"

/** Keys per page. */
const LIMIT = 50
/** Values shown in the page up to this many characters; the rest is in the download. */
const SHOWN = 100_000

type Query = {
  env?: string
  ns?: string
  prefix?: string
  cursor?: string
  trail?: string
  key?: string
  as?: string
  download?: string
}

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
    title: app ? `${t("appKv.title")} · ${app.name}` : t("appKv.title"),
  }
}

const pretty = (value: unknown) => JSON.stringify(value, null, 2) ?? "null"

/** The value as JSON when it is a JSON object or array, else undefined. */
function asJson(text: string | null): unknown {
  if (text === null || !/^\s*[[{]/.test(text)) return undefined
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

/**
 * The KV namespaces of an application environment (ADR-0090): keys by prefix a page at a time
 * (cursor in the URL), a value as text, pretty JSON or a download, with its metadata and
 * expiration; store and delete values with config:deploy.
 */
export default async function KvPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; application: string }>
  searchParams: Promise<Query>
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
  const deployable = canDeploy(entry)
  const environment =
    app.environments.find((e) => e === query.env) ?? app.environments[0] ?? null

  // The namespaces of the environment's live version; 404 while it has none.
  let namespaces: KvNamespace[] = []
  let problem: string | null = null
  if (environment) {
    try {
      namespaces = (
        await control<{ namespaces: KvNamespace[] }>(
          kvApi(tenant, id, environment)
        )
      ).namespaces
    } catch (error) {
      problem =
        error instanceof ApiError && error.status === 404
          ? t("appKv.notDeployed", { environment })
          : t("appKv.unavailable", { error: errorMessage(error) })
    }
  }
  const namespace =
    namespaces.find((n) => n.name === query.ns) ?? namespaces[0] ?? null

  const prefix = query.prefix ?? ""
  const cursor = query.cursor || undefined
  const trail = (query.trail ?? "").split(",").filter(Boolean)
  const state = {
    env: environment ?? undefined,
    ns: namespace?.name,
    prefix: prefix || undefined,
    cursor,
    trail: trail.length > 0 ? trail.join(",") : undefined,
  }

  let keys: KvKeyPage | null = null
  let keysError: string | null = null
  if (environment && namespace?.database) {
    try {
      keys = await control<KvKeyPage>(
        `${kvApi(tenant, id, environment)}/${encodeURIComponent(namespace.name)}/keys?${new URLSearchParams(
          {
            prefix,
            limit: String(LIMIT),
            ...(cursor ? { cursor } : {}),
          }
        )}`
      )
    } catch (error) {
      keysError = t("appKv.unavailable", { error: errorMessage(error) })
    }
  }

  const key = query.key
  let value: KvValue | null = null
  let valueError: string | null = null
  if (environment && namespace?.database && key !== undefined) {
    try {
      value = await control<KvValue>(
        valueApi(tenant, id, environment, namespace.name, key)
      )
    } catch (error) {
      valueError =
        error instanceof ApiError && error.status === 404
          ? t("appKv.keyMissing")
          : t("appKv.unavailable", { error: errorMessage(error) })
    }
  }

  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  })
  const expires = (seconds: number | null | undefined) =>
    seconds ? dateTime.format(new Date(seconds * 1000)) : t("appKv.never")
  const back = `/t/${tenant}/applications/${id}`
  const at = Math.floor(now() / 1000)
  const put = (
    current: KvValue | null,
    trigger: string,
    icon: React.ReactElement,
    compact?: boolean
  ) =>
    environment && namespace?.database ? (
      <PutDialog
        t={t}
        action={putValue.bind(
          null,
          tenant,
          id,
          environment,
          namespace.name,
          prefix
        )}
        trigger={trigger}
        icon={icon}
        compact={compact}
        current={current}
        prefix={prefix}
        at={at}
      />
    ) : null

  const picker = (
    <form method="get" className="flex flex-wrap items-center gap-2">
      {app.environments.length > 1 && (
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
      )}
      {namespaces.length > 1 && (
        <NativeSelect
          name="ns"
          size="sm"
          defaultValue={namespace?.name ?? ""}
          aria-label={t("appKv.namespace")}
        >
          {namespaces.map((n) => (
            <NativeSelectOption key={n.name} value={n.name}>
              {n.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
      {(app.environments.length > 1 || namespaces.length > 1) && (
        <Button type="submit" variant="outline" size="sm">
          {t("appKv.show")}
        </Button>
      )}
    </form>
  )

  const page = trail.length + (cursor ? 2 : 1)
  const shownKeys = keys?.keys ?? []
  const from = (page - 1) * LIMIT + 1

  return (
    <>
      <Link
        href={back}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" />
        {app.name}
      </Link>
      <PageHeader
        title={t("appKv.title")}
        description={t("appKv.hint")}
        meta={
          environment ? (
            <>
              <span>
                {t("apps.environment")}: {environment}
              </span>
              {namespace && (
                <span>
                  {t("appKv.namespace")}: {namespace.name}
                </span>
              )}
            </>
          ) : undefined
        }
      >
        {deployable &&
          put(null, t("appKv.put"), <KeyRoundIcon data-icon="inline-start" />)}
      </PageHeader>
      {picker}
      {!environment ? (
        <EmptyState
          title={t("appKv.noEnvironment")}
          description={t("appKv.noEnvironmentHint")}
          icon={KeyRoundIcon}
        />
      ) : problem ? (
        <Alert>
          <AlertDescription>{problem}</AlertDescription>
        </Alert>
      ) : !namespace ? (
        <EmptyState
          title={t("appKv.noNamespaces")}
          description={t("appKv.noNamespacesHint")}
          icon={KeyRoundIcon}
        />
      ) : !namespace.database ? (
        <Alert>
          <AlertDescription>
            {t("appKv.notProvisioned", { namespace: namespace.name })}
          </AlertDescription>
        </Alert>
      ) : (
        <div
          className={
            key !== undefined
              ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start"
              : "flex flex-col gap-4"
          }
        >
          <div className="flex min-w-0 flex-col gap-4">
            {query.download === "failed" && (
              <Alert variant="destructive">
                <AlertDescription>{t("appKv.downloadFailed")}</AlertDescription>
              </Alert>
            )}
            {keysError && (
              <Alert variant="destructive">
                <AlertDescription>{keysError}</AlertDescription>
              </Alert>
            )}
            <DataTable
              id="kv-keys"
              toolbar={
                <SearchField
                  name="prefix"
                  value={prefix}
                  keep={{ env: state.env, ns: state.ns }}
                  placeholder={t("appKv.prefix")}
                />
              }
              columns={[
                { id: "key", header: t("appKv.key") },
                { id: "expiration", header: t("appKv.expiration") },
                { id: "metadata", header: t("appKv.metadata") },
                ...(deployable
                  ? [
                      {
                        id: "actions",
                        header: "",
                        align: "right" as const,
                        className: "w-0",
                      },
                    ]
                  : []),
              ]}
              empty={prefix ? t("appKv.noMatch", { prefix }) : t("appKv.empty")}
              emptyIcon={KeyRoundIcon}
              emptyDescription={prefix ? undefined : t("appKv.emptyHint")}
              rows={shownKeys.map((k) => ({
                id: k.name,
                cells: {
                  key: (
                    <NameCell
                      icon={KeyRoundIcon}
                      href={kvPage(tenant, id, { ...state, key: k.name })}
                    >
                      <span
                        className={
                          k.name === key
                            ? "font-mono font-semibold"
                            : "font-mono"
                        }
                      >
                        {k.name}
                      </span>
                    </NameCell>
                  ),
                  expiration: (
                    <span className="whitespace-nowrap text-muted-foreground">
                      {k.expiration ? expires(k.expiration) : "–"}
                    </span>
                  ),
                  metadata:
                    k.metadata !== undefined ? (
                      <code className="block max-w-xs truncate font-mono text-xs text-muted-foreground">
                        {JSON.stringify(k.metadata)}
                      </code>
                    ) : (
                      <span className="text-muted-foreground">–</span>
                    ),
                  actions: (
                    <ActionForm
                      action={deleteValue.bind(
                        null,
                        tenant,
                        id,
                        environment,
                        namespace.name,
                        k.name,
                        k.name === key ? kvPage(tenant, id, state) : null
                      )}
                      submit={t("appKv.delete")}
                      confirm={t("appKv.deleteConfirm", { key: k.name })}
                      success={t("appKv.deleted")}
                      icon={<Trash2Icon />}
                      variant="destructive"
                    />
                  ),
                },
              }))}
              footer={
                <CursorPager
                  href={(next, nextTrail) =>
                    kvPage(tenant, id, {
                      ...state,
                      cursor: next,
                      trail:
                        nextTrail.length > 0 ? nextTrail.join(",") : undefined,
                    })
                  }
                  cursor={cursor}
                  trail={trail}
                  next={keys?.cursor ?? null}
                  range={t("appKv.range", {
                    page: String(page),
                    from: String(shownKeys.length > 0 ? from : 0),
                    to: String(from + shownKeys.length - 1),
                  })}
                />
              }
            />
          </div>
          {key !== undefined && (
            <ValuePanel
              t={t}
              valueError={valueError}
              value={value}
              view={query.as}
              expires={expires}
              size={(bytes) => formatBytes(locale, bytes)}
              href={(change) => kvPage(tenant, id, { ...state, ...change })}
              download={`/t/${tenant}/applications/${id}/kv/value?${new URLSearchParams(
                { env: environment, ns: namespace.name, key }
              )}`}
              actions={
                deployable && value ? (
                  <>
                    {put(
                      value,
                      t("appKv.edit"),
                      <PencilIcon data-icon="inline-start" />,
                      true
                    )}
                    <ActionForm
                      action={deleteValue.bind(
                        null,
                        tenant,
                        id,
                        environment,
                        namespace.name,
                        value.key,
                        kvPage(tenant, id, state)
                      )}
                      submit={t("appKv.delete")}
                      confirm={t("appKv.deleteConfirm", { key: value.key })}
                      success={t("appKv.deleted")}
                      size="sm"
                      variant="destructive"
                    />
                  </>
                ) : null
              }
            />
          )}
        </div>
      )}
    </>
  )
}

/** The open key: its value (text, pretty JSON or bytes), metadata and expiration. */
function ValuePanel({
  t,
  value,
  valueError,
  view,
  expires,
  size,
  href,
  download,
  actions,
}: {
  t: Translate
  value: KvValue | null
  valueError: string | null
  view: string | undefined
  expires: (seconds: number | null) => string
  size: (bytes: number) => string
  href: (change: Record<string, string | undefined>) => string
  download: string
  actions: React.ReactNode
}) {
  if (!value) {
    return (
      <SectionCard
        title={t("appKv.value")}
        action={
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href={href({ key: undefined })} />}
          >
            {t("appKv.close")}
          </Button>
        }
      >
        <p className="text-sm text-muted-foreground">{valueError}</p>
      </SectionCard>
    )
  }
  const json = asJson(value.text)
  const kind =
    value.text === null ? "binary" : json !== undefined ? "json" : "text"
  const showJson = kind === "json" && view !== "text"
  const text = value.text ?? ""
  const cut = text.length > SHOWN
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <SectionCard
        title={<code className="font-mono break-all">{value.key}</code>}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge tone={kind === "binary" ? "neutral" : "info"}>
              {t(`appKv.kind.${kind}`)}
            </StatusBadge>
            <span className="tabular-nums">{size(value.size)}</span>
          </span>
        }
        action={
          <>
            {actions}
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href={href({ key: undefined, as: undefined })} />}
            >
              {t("appKv.close")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {kind === "json" && (
              <>
                <Button
                  variant={showJson ? "secondary" : "ghost"}
                  size="sm"
                  nativeButton={false}
                  render={
                    <Link href={href({ key: value.key, as: undefined })} />
                  }
                >
                  {t("appKv.asJson")}
                </Button>
                <Button
                  variant={showJson ? "ghost" : "secondary"}
                  size="sm"
                  nativeButton={false}
                  render={<Link href={href({ key: value.key, as: "text" })} />}
                >
                  {t("appKv.asText")}
                </Button>
              </>
            )}
            <Button
              variant="outline"
              size="sm"
              className="ml-auto"
              nativeButton={false}
              render={<a href={download} />}
            >
              <DownloadIcon data-icon="inline-start" />
              {t("appKv.download")}
            </Button>
          </div>
          {kind === "binary" ? (
            <p className="text-sm text-muted-foreground">
              {t("appKv.binaryHint")}
            </p>
          ) : (
            <>
              <Code
                value={
                  showJson ? pretty(json) : cut ? text.slice(0, SHOWN) : text
                }
                language={showJson ? "json" : "plain"}
                size="sm"
                wrap
                contentClassName="max-h-[32rem]"
              />
              {cut && !showJson && (
                <p className="text-xs text-muted-foreground">
                  {t("appKv.truncated")}
                </p>
              )}
            </>
          )}
        </div>
      </SectionCard>
      <DetailList
        title={t("appKv.facts")}
        rows
        items={[
          { label: t("appKv.size"), value: size(value.size) },
          {
            label: t("appKv.expiration"),
            value: value.expiration ? (
              <span className="flex flex-col items-end gap-0.5">
                <span>{expires(value.expiration)}</span>
                <code
                  className="font-mono text-xs text-muted-foreground"
                  title={t("appKv.expirationEpoch")}
                >
                  {value.expiration}
                </code>
              </span>
            ) : (
              expires(value.expiration)
            ),
          },
        ]}
      />
      <SectionCard title={t("appKv.metadata")}>
        {value.metadata !== null && value.metadata !== undefined ? (
          <Code
            value={pretty(value.metadata)}
            language="json"
            size="sm"
            wrap
            contentClassName="max-h-64"
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("appKv.noMetadata")}
          </p>
        )}
      </SectionCard>
    </div>
  )
}

/** Store a value: a new key, or the open one with its current value and metadata. */
function PutDialog({
  t,
  action,
  trigger,
  icon,
  compact,
  current,
  prefix,
  at,
}: {
  t: Translate
  action: React.ComponentProps<typeof CreateDialog>["action"]
  trigger: string
  icon: React.ReactElement
  compact?: boolean
  current: KvValue | null
  prefix: string
  /** Now, in seconds since the epoch. */
  at: number
}) {
  const binary = current !== null && current.text === null
  // Editing keeps the exact expiry: the absolute field starts at it (UTC, to the second).
  const expiresAt =
    current?.expiration != null && current.expiration - at >= 60
      ? new Date(current.expiration * 1000).toISOString().slice(0, 19)
      : undefined
  const earliest = new Date((at + 60) * 1000).toISOString().slice(0, 16)
  return (
    <CreateDialog
      trigger={trigger}
      title={current ? t("appKv.editTitle") : t("appKv.put")}
      description={t("appKv.putHint")}
      action={action}
      submit={t("appKv.save")}
      icon={compact ? false : icon}
      compact={compact}
    >
      <TextField
        name="key"
        label={t("appKv.key")}
        defaultValue={current?.key ?? prefix}
        required
        maxLength={512}
        readOnly={current !== null}
        className="font-mono"
      />
      <SelectField
        name="encoding"
        label={t("appKv.encoding")}
        defaultValue={binary ? "base64" : "text"}
        options={[
          { value: "text", label: t("appKv.encoding.text") },
          { value: "base64", label: t("appKv.encoding.base64") },
        ]}
      />
      <TextAreaField
        name="value"
        label={t("appKv.value")}
        description={t("appKv.valueHint")}
        defaultValue={current ? (current.text ?? current.base64) : ""}
        rows={8}
        className="font-mono text-xs"
      />
      <TextAreaField
        name="metadata"
        label={t("appKv.metadata")}
        description={t("appKv.metadataHint")}
        defaultValue={
          current?.metadata !== null && current?.metadata !== undefined
            ? JSON.stringify(current.metadata)
            : ""
        }
        rows={3}
        className="font-mono text-xs"
      />
      <TextField
        name="ttl"
        type="number"
        min={60}
        label={t("appKv.ttl")}
        description={t("appKv.ttlHint")}
      />
      <TextField
        name="expires_at"
        type="datetime-local"
        step={1}
        min={earliest}
        label={t("appKv.expiresAt")}
        description={t("appKv.expiresAtHint")}
        defaultValue={expiresAt ?? ""}
      />
    </CreateDialog>
  )
}
