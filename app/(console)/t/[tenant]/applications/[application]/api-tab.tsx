import Link from "next/link"

import { DataTable } from "@/components/app/data-table"
import { Pager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { EmptyState } from "@/components/opngw/empty-state"
import { StatusBadge } from "@/components/opngw/status-badge"
import { Badge } from "@/components/ui/badge"
import { ApiError, control } from "@/lib/control"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import type { ApiVersionPage, Application, ApplicationApis } from "@/lib/types"

import type { Context } from "./tabs"

/** Page parameter of the version history. */
const PAGE = "vpage"
const METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
  "trace",
] as const

/** The parts of an OpenAPI document the reference shows. */
interface OpenApiDocument {
  info?: { title?: string; version?: string; description?: string }
  servers?: { url?: string; description?: string }[]
  paths?: Record<string, Record<string, unknown>>
}

interface Operation {
  summary?: string
  description?: string
  operationId?: string
  deprecated?: boolean
  tags?: string[]
  parameters?: {
    name?: string
    in?: string
    required?: boolean
    description?: string
    schema?: { type?: string; format?: string }
    $ref?: string
  }[]
  requestBody?: { required?: boolean; content?: Record<string, unknown> }
  responses?: Record<string, { description?: string; $ref?: string }>
}

/** What the APIs tab shows (opngw ADR-0082 addendum 2026-12-06). */
export interface ApisData {
  /** `null` on a control plane without the portal listing. */
  listing: ApplicationApis | null
  /** The API, environment and version the reference shows. */
  selected: {
    component: string
    environment: string
    version: string | null
  } | null
  /** The selected document; `null` when it could not be read. */
  document: OpenApiDocument | null
  /** The selected API's versions in its environment, a page at a time. */
  history: ApiVersionPage | null
  page: number
}

/**
 * Loads the developer-portal listing of the application's `api` components and, for the API
 * chosen by `api`, `aenv` and `aver` (default: the first API in its first environment that runs
 * a document), the document for the reference and its version history (paged by `vpage`).
 */
export async function loadApis(
  tenant: string,
  app: Application,
  query: { api?: string; aenv?: string; aver?: string; vpage?: string }
): Promise<ApisData> {
  const base = `/tenants/${tenant}/applications/${app.id}`
  const page = pageOf(query.vpage)
  const listing = await control<ApplicationApis>(`${base}/apis`).catch(
    (error: unknown) => {
      if (error instanceof ApiError && error.status !== 401) return null
      throw error
    }
  )
  const api =
    listing?.apis.find((a) => a.component === query.api) ?? listing?.apis[0]
  const environment =
    api?.environments.find((e) => e.environment === query.aenv) ??
    api?.environments.find((e) => e.version !== null)
  if (!api || !environment) {
    return { listing, selected: null, document: null, history: null, page }
  }
  const version = query.aver?.trim() || null
  const path = `${base}/environments/${encodeURIComponent(environment.environment)}/openapi/${encodeURIComponent(api.component)}`
  const [document, history] = await Promise.all([
    environment.version !== null || version
      ? control<OpenApiDocument>(
          version ? `${path}?${new URLSearchParams({ version })}` : path
        ).catch(() => null)
      : Promise.resolve(null),
    control<ApiVersionPage>(
      `${base}/apis/versions?${new URLSearchParams({
        component: api.component,
        environment: environment.environment,
        offset: String((page - 1) * PAGE_SIZE),
        limit: String(PAGE_SIZE),
      })}`
    ).catch(() => null),
  ])
  return {
    listing,
    selected: {
      component: api.component,
      environment: environment.environment,
      version,
    },
    document,
    history,
    page,
  }
}

const tagOf = (op: Operation) => op.tags?.[0] ?? ""

/** The operations of a document grouped by their first tag, in document order. */
function operations(document: OpenApiDocument) {
  const groups = new Map<
    string,
    { path: string; method: string; op: Operation }[]
  >()
  for (const [path, item] of Object.entries(document.paths ?? {})) {
    for (const method of METHODS) {
      const op = item[method] as Operation | undefined
      if (!op || typeof op !== "object") continue
      const tag = tagOf(op)
      groups.set(tag, [...(groups.get(tag) ?? []), { path, method, op }])
    }
  }
  return [...groups.entries()]
}

/**
 * The developer portal of the application (opngw ADR-0082 addendum 2026-12-06): each `api`
 * component with an `openapi:` document, its version and URLs per environment, its versions, and
 * the rendered reference of the chosen environment or version.
 */
export function ApisTab({ ctx, data }: { ctx: Context; data: ApisData }) {
  const { t, tenant, app, dateTime } = ctx
  const { listing, selected, document, history } = data
  if (!listing) {
    return (
      <EmptyState
        title={t("appApis.unavailable")}
        description={t("appApis.unavailableHint")}
      />
    )
  }
  if (listing.apis.length === 0) {
    return (
      <EmptyState
        title={t("appApis.empty")}
        description={t("appApis.emptyHint")}
      />
    )
  }
  const tab = (params: Record<string, string>) =>
    `?${new URLSearchParams({ tab: "apis", ...params })}`
  const json = (environment: string, component: string, version?: string) =>
    `/t/${tenant}/applications/${app.id}/openapi/${encodeURIComponent(environment)}/${encodeURIComponent(component)}${version ? `?${new URLSearchParams({ version })}` : ""}`
  return (
    <div className="flex flex-col gap-4">
      {listing.apis.map((api) => (
        <SectionCard
          key={api.component}
          title={
            <span className="inline-flex items-center gap-2">
              {api.title}
              <Badge variant="outline" className="font-mono">
                {api.component}
              </Badge>
            </span>
          }
          description={api.description ?? t("appApis.noDescription")}
          flush
        >
          <DataTable
            bare
            id={`api-${api.component}`}
            columns={[
              { id: "environment", header: t("appApis.environment") },
              { id: "version", header: t("appApis.version") },
              { id: "urls", header: t("appApis.urls") },
              {
                id: "operations",
                header: t("appApis.operations"),
                align: "right",
              },
              { id: "actions", header: "", align: "right" },
            ]}
            empty={t("appApis.noEnvironments")}
            rows={api.environments.map((e) => ({
              id: e.environment,
              cells: {
                environment: (
                  <span className="font-medium">{e.environment}</span>
                ),
                version:
                  e.version === null ? (
                    <span className="text-muted-foreground">
                      {t("appApis.notDeployed")}
                    </span>
                  ) : (
                    <code className="font-mono text-xs">{e.version}</code>
                  ),
                urls:
                  e.urls.length === 0 ? (
                    <span className="text-muted-foreground">–</span>
                  ) : (
                    <span className="flex flex-col">
                      {e.urls.map((url) => (
                        <code key={url} className="font-mono text-xs">
                          {url}
                        </code>
                      ))}
                    </span>
                  ),
                operations: (
                  <span className="tabular-nums">{e.operations}</span>
                ),
                actions:
                  e.version === null ? null : (
                    <span className="inline-flex gap-3 text-sm">
                      <Link
                        className="underline-offset-4 hover:underline"
                        href={tab({ api: api.component, aenv: e.environment })}
                      >
                        {t("appApis.reference")}
                      </Link>
                      <a
                        className="underline-offset-4 hover:underline"
                        href={json(e.environment, api.component)}
                      >
                        JSON
                      </a>
                    </span>
                  ),
              },
            }))}
          />
          <div className="flex flex-col gap-2 border-t p-4 text-sm">
            <span className="text-muted-foreground">
              {t("appApis.source", {
                path: api.path,
                validation: api.validation,
              })}
            </span>
            {api.versions.length > 0 && (
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">
                  {t("appApis.versions")}
                </span>
                {api.versions.map((v) => (
                  <Badge
                    key={v.version}
                    variant={v.live_in.length > 0 ? "secondary" : "outline"}
                    title={t("appApis.versionHint", {
                      environments: v.environments.join(", "),
                      date: dateTime.format(new Date(v.last_deployed_at)),
                    })}
                  >
                    <span className="font-mono">{v.version}</span>
                    {v.live_in.length > 0 && (
                      <span className="text-muted-foreground">
                        {v.live_in.join(", ")}
                      </span>
                    )}
                  </Badge>
                ))}
              </span>
            )}
          </div>
        </SectionCard>
      ))}

      {selected && (
        <SectionCard
          id="reference"
          title={t("appApis.referenceTitle", {
            title: document?.info?.title ?? selected.component,
            version: document?.info?.version ?? "–",
          })}
          description={t("appApis.referenceHint", {
            component: selected.component,
            environment: selected.environment,
          })}
          action={
            <a
              className="text-sm underline-offset-4 hover:underline"
              href={json(
                selected.environment,
                selected.component,
                selected.version ?? undefined
              )}
            >
              {t("appApis.download")}
            </a>
          }
        >
          {document ? (
            <Reference ctx={ctx} document={document} />
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("appApis.noDocument")}
            </p>
          )}
        </SectionCard>
      )}

      {selected && history && (
        <>
          <SectionCard
            title={t("appApis.history", { environment: selected.environment })}
            description={t("appApis.historyHint")}
            flush
          >
            <DataTable
              bare
              id="api-history"
              columns={[
                { id: "version", header: t("appApis.version") },
                { id: "title", header: t("appApis.title") },
                { id: "deployed", header: t("appApis.lastDeployed") },
                {
                  id: "revisions",
                  header: t("appApis.revisions"),
                  align: "right",
                },
                { id: "actions", header: "", align: "right" },
              ]}
              empty={t("appApis.noVersions")}
              rows={history.versions.map((v) => ({
                id: `${v.environment}-${v.version}`,
                cells: {
                  version: (
                    <span className="inline-flex items-center gap-2">
                      <code className="font-mono text-xs">{v.version}</code>
                      {v.live && (
                        <StatusBadge tone="success">
                          {t("appApis.live")}
                        </StatusBadge>
                      )}
                    </span>
                  ),
                  title: v.title || "–",
                  deployed: dateTime.format(new Date(v.last_deployed_at)),
                  revisions:
                    v.revisions > 1 ? (
                      <span
                        className="text-amber-600 tabular-nums dark:text-amber-400"
                        title={t("appApis.changedHint")}
                      >
                        {v.revisions}
                      </span>
                    ) : (
                      <span className="tabular-nums">{v.revisions}</span>
                    ),
                  actions: (
                    <Link
                      className="text-sm underline-offset-4 hover:underline"
                      href={`${tab({
                        api: v.component,
                        aenv: v.environment,
                        aver: v.version,
                      })}#reference`}
                    >
                      {t("appApis.reference")}
                    </Link>
                  ),
                },
              }))}
            />
          </SectionCard>
          <Pager
            page={data.page}
            total={history.total}
            name={PAGE}
            params={{
              tab: "apis",
              api: selected.component,
              aenv: selected.environment,
              aver: selected.version ?? undefined,
            }}
          />
        </>
      )}
    </div>
  )
}

const METHOD_TONE: Record<string, string> = {
  get: "text-sky-700 dark:text-sky-400",
  post: "text-emerald-700 dark:text-emerald-400",
  put: "text-amber-700 dark:text-amber-400",
  patch: "text-amber-700 dark:text-amber-400",
  delete: "text-red-700 dark:text-red-400",
}

/** The rendered reference of an OpenAPI document: servers, then operations by tag. */
function Reference({
  ctx,
  document,
}: {
  ctx: Context
  document: OpenApiDocument
}) {
  const { t } = ctx
  const groups = operations(document)
  return (
    <div className="flex flex-col gap-6 text-sm">
      {document.info?.description && (
        <p className="whitespace-pre-line text-muted-foreground">
          {document.info.description}
        </p>
      )}
      {(document.servers ?? []).length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="font-medium">{t("appApis.servers")}</span>
          {(document.servers ?? []).map((s) => (
            <code key={s.url} className="font-mono text-xs">
              {s.url}
              {s.description ? ` — ${s.description}` : ""}
            </code>
          ))}
        </div>
      )}
      {groups.length === 0 && (
        <p className="text-muted-foreground">{t("appApis.noOperations")}</p>
      )}
      {groups.map(([tag, ops]) => (
        <section key={tag || "-"} className="flex flex-col gap-3">
          {tag && <h3 className="font-semibold">{tag}</h3>}
          {ops.map(({ path, method, op }) => (
            <details
              key={`${method} ${path}`}
              className="rounded-lg border px-3 py-2 open:pb-3"
            >
              <summary className="flex cursor-pointer flex-wrap items-baseline gap-2">
                <span
                  className={`w-16 font-mono text-xs font-semibold uppercase ${METHOD_TONE[method] ?? ""}`}
                >
                  {method}
                </span>
                <code
                  className={`font-mono text-xs ${op.deprecated ? "line-through" : ""}`}
                >
                  {path}
                </code>
                {op.summary && (
                  <span className="text-muted-foreground">{op.summary}</span>
                )}
              </summary>
              <div className="mt-2 flex flex-col gap-3 pl-1">
                {op.description && (
                  <p className="whitespace-pre-line text-muted-foreground">
                    {op.description}
                  </p>
                )}
                {op.operationId && (
                  <span className="text-xs text-muted-foreground">
                    operationId{" "}
                    <code className="font-mono">{op.operationId}</code>
                  </span>
                )}
                {(op.parameters ?? []).length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="font-medium">
                      {t("appApis.parameters")}
                    </span>
                    <ul className="flex flex-col gap-1">
                      {(op.parameters ?? []).map((p, i) => (
                        <li key={`${p.in}-${p.name ?? p.$ref ?? i}`}>
                          <code className="font-mono text-xs">
                            {p.name ?? p.$ref}
                          </code>{" "}
                          <span className="text-xs text-muted-foreground">
                            {[
                              p.in,
                              p.schema?.type,
                              p.schema?.format,
                              p.required ? t("appApis.required") : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                          {p.description && (
                            <span className="text-muted-foreground">
                              {" "}
                              — {p.description}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {op.requestBody && (
                  <div className="flex flex-col gap-1">
                    <span className="font-medium">{t("appApis.body")}</span>
                    <span className="text-xs text-muted-foreground">
                      {[
                        ...Object.keys(op.requestBody.content ?? {}),
                        op.requestBody.required ? t("appApis.required") : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                )}
                {op.responses && (
                  <div className="flex flex-col gap-1">
                    <span className="font-medium">
                      {t("appApis.responses")}
                    </span>
                    <ul className="flex flex-col gap-1">
                      {Object.entries(op.responses).map(([code, r]) => (
                        <li key={code}>
                          <code className="font-mono text-xs">{code}</code>{" "}
                          <span className="text-muted-foreground">
                            {r.description ?? r.$ref ?? ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          ))}
        </section>
      ))}
    </div>
  )
}
