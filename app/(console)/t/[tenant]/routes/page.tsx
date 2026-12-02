import Link from "next/link"
import { RouteIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { AccessFields } from "@/components/api-fields"
import { FormTagInput } from "@/components/form-controls"
import { PagedTable } from "@/components/paged-table"
import { RefBadge } from "@/components/ref-badge"
import { SearchBar } from "@/components/search-bar"
import { CreateDialog } from "@/components/create-dialog"
import { FieldDescription } from "@/components/ui/field"
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField,
} from "@/components/field"
import { DataTable } from "@/components/data-table"
import { PageHeader } from "@/components/page-header"
import { SettingsSection } from "@/components/settings-list"
import { Badge } from "@/components/ui/badge"
import { load, loadIssuers } from "@/lib/control"
import { matches } from "@/lib/search"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type {
  Api,
  ManagedRoute,
  Pool,
  RateLimit,
  Route,
  RouteAccess,
} from "@/lib/types"

import { createRoute, deleteRoute } from "../actions"

export default async function RoutesPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant }, { q, page }] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const t = await getT()
  const [routes, apis, pools, directories, managed] = await Promise.all([
    load<Route[]>(`/tenants/${tenant}/routes`),
    load<Api[]>(`/tenants/${tenant}/apis`),
    load<Pool[]>(`/tenants/${tenant}/pools`),
    loadIssuers(tenant),
    load<ManagedRoute[]>(`/tenants/${tenant}/managed-routes`),
  ])
  const directoryName = new Map(directories.map((d) => [d.id, d.name]))
  const describe = (a: RouteAccess) => {
    if (a.public) return t("access.public")
    const parts = [
      a.api_key && t("access.apiKey"),
      a.oauth &&
        `${t("access.oauth")} (${directoryName.get(a.oauth.directory) ?? "?"}${
          a.oauth.organization ? `, ${t("access.organizationShort")}` : ""
        })`,
    ].filter(Boolean)
    const scopes = [
      ...(a.api_key?.scopes ?? []),
      ...(a.oauth?.scopes ?? []),
      ...(a.oauth?.permissions ?? []),
    ]
    return `${parts.join(" / ")}${scopes.length ? ` · ${[...new Set(scopes)].join(" ")}` : ""}`
  }
  const windows = [
    [1, t("rate.second")],
    [60, t("rate.minute")],
    [3600, t("rate.hour")],
    [86400, t("rate.day")],
  ] as const
  const windowName = new Map<number, string>(windows)
  const describeLimits = (limits: RateLimit[]) =>
    limits.length
      ? limits
          .map(
            (l) =>
              `${l.requests}/${windowName.get(l.window_seconds) ?? `${l.window_seconds}s`} ${t(`rate.key.${l.key}`)}`
          )
          .join(" · ")
      : "–"
  const writable = canWrite(entry)
  const apiName = new Map(apis.map((a) => [a.id, a.name]))
  const poolName = new Map(pools.map((p) => [p.id, p.name]))
  return (
    <>
      <PageHeader
        icon={RouteIcon}
        title={t("routes.title")}
        description={t("routes.hint")}
      >
        {writable && apis.length > 0 && pools.length > 0 && (
          <CreateDialog
            trigger={t("routes.new")}
            title={t("routes.new")}
            action={createRoute.bind(null, tenant)}
            submit={t("common.create")}
            sections={[
              {
                value: "general",
                label: t("routes.tabGeneral"),
                content: (
                  <>
                    <TextField
                      name="host"
                      label={t("routes.host")}
                      hint={t("routes.hostHint")}
                    />
                    <TextField
                      name="prefix"
                      label={t("routes.prefix")}
                      required
                      placeholder="/users"
                    />
                    <SelectField
                      id="api_id"
                      label={t("routes.api")}
                      name="api_id"
                      required
                    >
                      {apis.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </SelectField>
                    <SelectField
                      id="version"
                      label={t("routes.version")}
                      hint={t("routes.versionHint")}
                      name="version"
                      defaultValue=""
                    >
                      <option value="">{t("versions.none")}</option>
                      {[
                        ...new Set(
                          apis.flatMap((a) => a.versions.map((v) => v.name))
                        ),
                      ].map((name) => (
                        <option key={name} value={name}>
                          v{name}
                        </option>
                      ))}
                    </SelectField>
                    <SelectField
                      id="pool_id"
                      label={t("routes.pool")}
                      name="pool_id"
                      required
                    >
                      {pools.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </SelectField>
                    <CheckboxField
                      name="strip_prefix"
                      label={t("routes.strip")}
                    />
                    <CheckboxField
                      name="websockets"
                      label={t("routes.websockets")}
                      hint={t("routes.websocketsHint")}
                    />
                  </>
                ),
              },
              {
                value: "access",
                label: t("access.title"),
                content: (
                  <>
                    <AccessFields directories={directories} />
                  </>
                ),
              },
              {
                value: "rate",
                label: t("limits.title"),
                content: (
                  <>
                    <FieldDescription>{t("rate.hint")}</FieldDescription>
                    {(["ip", "credential", "route"] as const).map((key) => (
                      <div
                        key={key}
                        className="grid grid-cols-[minmax(0,1fr)_8rem] items-end gap-3"
                      >
                        <TextField
                          fieldClassName="min-w-0"
                          name={`rl_${key}_requests`}
                          type="number"
                          min={1}
                          max={10000000}
                          label={t(`rate.key.${key}`)}
                          placeholder={t("rate.unlimited")}
                        />
                        <SelectField
                          className="min-w-0"
                          id={`rl_${key}_window`}
                          label={t("rate.per")}
                          name={`rl_${key}_window`}
                          defaultValue="60"
                        >
                          {windows.map(([seconds, name]) => (
                            <option key={seconds} value={seconds}>
                              {name}
                            </option>
                          ))}
                        </SelectField>
                      </div>
                    ))}
                    <FieldDescription>{t("quota.hint")}</FieldDescription>
                    <div className="grid grid-cols-[minmax(0,1fr)_8rem] items-end gap-3">
                      <TextField
                        fieldClassName="min-w-0"
                        name="quota_requests"
                        type="number"
                        min={1}
                        label={t("quota.requests")}
                        placeholder={t("rate.unlimited")}
                      />
                      <SelectField
                        className="min-w-0"
                        id="quota_period"
                        label={t("rate.per")}
                        name="quota_period"
                        defaultValue="month"
                      >
                        <option value="day">{t("rate.day")}</option>
                        <option value="month">{t("quota.month")}</option>
                      </SelectField>
                    </div>
                    <TextField
                      name="max_body_kib"
                      type="number"
                      min={1}
                      max={1048576}
                      label={t("limits.body")}
                      hint={t("limits.bodyHint")}
                      placeholder={t("limits.nodeLimit")}
                    />
                  </>
                ),
              },
              {
                value: "resilience",
                label: t("resilience.title"),
                content: (
                  <>
                    <FieldDescription>{t("resilience.hint")}</FieldDescription>
                    <TextField
                      name="timeout_ms"
                      type="number"
                      min={1}
                      max={300000}
                      label={t("resilience.timeout")}
                      hint={t("resilience.timeoutHint")}
                      placeholder={t("limits.nodeLimit")}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <SelectField
                        className="min-w-0"
                        id="retry_attempts"
                        name="retry_attempts"
                        label={t("resilience.retries")}
                        defaultValue="0"
                      >
                        {[0, 1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n === 0 ? t("common.off") : n}
                          </option>
                        ))}
                      </SelectField>
                      <TextField
                        fieldClassName="min-w-0"
                        name="retry_per_try_ms"
                        type="number"
                        min={1}
                        max={300000}
                        label={t("resilience.perTry")}
                        placeholder={t("resilience.rest")}
                      />
                    </div>
                    <FormTagInput
                      name="retry_on"
                      label={t("resilience.on")}
                      description={t("resilience.onHint")}
                      defaultValue={["502", "503", "504"]}
                      placeholder="503"
                    />
                  </>
                ),
              },
              {
                value: "rewrite",
                label: t("rewrite.title"),
                content: (
                  <>
                    <FieldDescription>{t("rewrite.hint")}</FieldDescription>
                    <TextField
                      name="rewrite_prefix"
                      label={t("rewrite.prefix")}
                      hint={t("rewrite.prefixHint")}
                      placeholder="/internal/v1"
                    />
                    <TextAreaField
                      name="req_set"
                      label={t("rewrite.requestSet")}
                      hint={t("rewrite.setHint")}
                      placeholder="X-Tenant: acme"
                      rows={2}
                    />
                    <FormTagInput
                      name="req_remove"
                      label={t("rewrite.requestRemove")}
                      placeholder="cookie"
                    />
                    <TextAreaField
                      name="res_set"
                      label={t("rewrite.responseSet")}
                      placeholder="Cache-Control: no-store"
                      rows={2}
                    />
                    <FormTagInput
                      name="res_remove"
                      label={t("rewrite.responseRemove")}
                      placeholder="server"
                    />
                  </>
                ),
              },
              {
                value: "cors",
                label: "CORS",
                content: (
                  <>
                    <FieldDescription>{t("cors.hint")}</FieldDescription>
                    <FormTagInput
                      name="cors_origins"
                      label={t("cors.origins")}
                      description={t("cors.originsHint")}
                      placeholder="https://app.example.com"
                    />
                    <FormTagInput
                      name="cors_methods"
                      label={t("cors.methods")}
                      defaultValue={[
                        "GET",
                        "HEAD",
                        "POST",
                        "PUT",
                        "PATCH",
                        "DELETE",
                      ]}
                    />
                    <FormTagInput
                      name="cors_headers"
                      label={t("cors.headers")}
                      description={t("cors.headersHint")}
                      placeholder="authorization"
                    />
                    <FormTagInput
                      name="cors_expose"
                      label={t("cors.expose")}
                      placeholder="x-request-id"
                    />
                    <CheckboxField
                      name="cors_credentials"
                      label={t("cors.credentials")}
                    />
                    <TextField
                      name="cors_max_age"
                      type="number"
                      min={0}
                      max={86400}
                      label={t("cors.maxAge")}
                      placeholder="600"
                    />
                  </>
                ),
              },
            ]}
          />
        )}
      </PageHeader>
      {writable && (apis.length === 0 || pools.length === 0) && (
        <p className="text-sm text-muted-foreground">
          {t("routes.needApiAndPool")}
        </p>
      )}
      <SearchBar
        placeholder={t("search.table")}
        value={q}
        reload={t("search.reload")}
      />
      <PagedTable
        paged={{ page, params: { q } }}
        columns={[
          t("routes.host"),
          t("routes.prefix"),
          t("access.title"),
          t("limits.title"),
          t("routes.api"),
          t("routes.pool"),
          t("routes.strip"),
          "",
        ]}
        empty={t("routes.empty")}
        rows={routes
          .filter((r) => matches(q, r.host, r.prefix))
          .map((r) => [
            r.host ?? (
              <span key="h" className="text-muted-foreground">
                {t("common.any")}
              </span>
            ),
            <span key="p" className="flex flex-wrap items-center gap-1.5">
              <code>{r.prefix}</code>
              {r.version && (
                <RefBadge href={`/t/${tenant}/apis/${r.api_id}`}>
                  v{r.version}
                </RefBadge>
              )}
              {r.rewrite && (
                <Badge variant="outline">{t("rewrite.badge")}</Badge>
              )}
              {r.cors && <Badge variant="outline">CORS</Badge>}
              {r.websockets && <Badge variant="outline">WebSocket</Badge>}
            </span>,
            describe(r.access),
            [
              describeLimits(r.rate_limits),
              ...(r.quotas ?? []).map(
                (q) =>
                  `${q.requests}/${q.period === "day" ? t("rate.day") : t("quota.month")} ${t(`rate.key.${q.key}`)}`
              ),
              r.max_body_bytes
                ? t("limits.bodyShort", {
                    size: `${Math.round(r.max_body_bytes / 1024)} KiB`,
                  })
                : "–",
              r.timeout_ms
                ? t("resilience.timeoutShort", { ms: String(r.timeout_ms) })
                : "–",
              r.retries
                ? t("resilience.retriesShort", {
                    n: String(r.retries.attempts),
                  })
                : "–",
            ]
              .filter((x) => x !== "–")
              .join(" · ") || "–",
            apiName.has(r.api_id) ? (
              <RefBadge
                key="api"
                href={`/t/${tenant}/apis?q=${encodeURIComponent(apiName.get(r.api_id) ?? "")}`}
              >
                {apiName.get(r.api_id)}
              </RefBadge>
            ) : (
              "–"
            ),
            poolName.has(r.pool_id) ? (
              <RefBadge
                key="pool"
                href={`/t/${tenant}/target-pools?q=${encodeURIComponent(poolName.get(r.pool_id) ?? "")}`}
              >
                {poolName.get(r.pool_id)}
              </RefBadge>
            ) : (
              "–"
            ),
            r.strip_prefix ? t("common.yes") : t("common.no"),
            writable ? (
              <ActionForm
                key="d"
                action={deleteRoute.bind(null, tenant, r.id)}
                submit={t("common.delete")}
                icon={<Trash2Icon />}
              />
            ) : null,
          ])}
      />
      {managed.length > 0 && (
        <SettingsSection
          title={t("routes.managed")}
          description={t("routes.managedHint")}
        >
          <DataTable
            columns={[
              t("routes.host"),
              t("routes.prefix"),
              t("nav.applications"),
              t("routes.access"),
              t("routes.targets"),
            ]}
            empty="–"
            rows={managed.map((m) => [
              m.host ?? "*",
              <code key="p" className="text-xs">
                {m.prefix}
              </code>,
              <Link
                key="a"
                href={`/t/${tenant}/applications/${m.application_id}`}
                className="text-kumo-link underline-offset-4 hover:underline"
              >
                {m.application} · {m.environment}
              </Link>,
              m.access.map((a) => t(`routes.accessKind.${a}`)).join(" / "),
              m.targets,
            ])}
          />
        </SettingsSection>
      )}
    </>
  )
}
