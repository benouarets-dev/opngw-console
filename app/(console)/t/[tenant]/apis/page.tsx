import { BoxesIcon, FileUpIcon, FileXIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"

import { ActionForm } from "@/components/action-form"
import { PagedTable } from "@/components/paged-table"
import { RefBadge, RefList } from "@/components/ref-badge"
import { SearchBar } from "@/components/search-bar"
import { CreateDialog } from "@/components/create-dialog"
import { AccessFields, SchemaFields } from "@/components/api-fields"
import { SelectField, TextField } from "@/components/field"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/page-header"
import { load, loadIssuers } from "@/lib/control"
import { liveStatus } from "@/lib/versions"
import { matches } from "@/lib/search"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { Api, Pool, Route, VersionStatus } from "@/lib/types"

import {
  createApi,
  deleteApi,
  deleteApiSchema,
  importApi,
  setApiSchema,
} from "../actions"

const STATUSES: VersionStatus[] = [
  "draft",
  "beta",
  "stable",
  "deprecated",
  "retired",
]

export default async function ApisPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant }, { q, page }] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const t = await getT()
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now()
  const [apis, routes, pools, directories] = await Promise.all([
    load<Api[]>(`/tenants/${tenant}/apis`),
    load<Route[]>(`/tenants/${tenant}/routes`),
    load<Pool[]>(`/tenants/${tenant}/pools`),
    loadIssuers(tenant),
  ])
  const writable = canWrite(entry)
  return (
    <>
      <PageHeader
        icon={BoxesIcon}
        title={t("apis.title")}
        description={t("apis.hint")}
      >
        {writable && pools.length > 0 && (
          <CreateDialog
            trigger={t("import.title")}
            title={t("import.title")}
            description={t("import.hint")}
            action={importApi.bind(null, tenant)}
            submit={t("import.submit")}
            sections={[
              {
                value: "document",
                label: t("import.document"),
                content: <SchemaFields id="import" />,
              },
              {
                value: "api",
                label: t("import.api"),
                content: (
                  <>
                    <SelectField
                      id="import-api"
                      label={t("import.api")}
                      hint={t("import.apiHint")}
                      name="api_id"
                      defaultValue=""
                    >
                      <option value="">{t("import.fromTitle")}</option>
                      {apis.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </SelectField>
                    <TextField
                      name="version"
                      label={t("versions.name")}
                      hint={t("import.versionHint")}
                      pattern="[a-z0-9][a-z0-9.\-]{0,31}"
                      placeholder="2"
                    />
                    <SelectField
                      id="import-status"
                      label={t("versions.status")}
                      hint={t("import.statusHint")}
                      name="status"
                      defaultValue="beta"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {t(`versions.status.${s}`)}
                        </option>
                      ))}
                    </SelectField>
                  </>
                ),
              },
              {
                value: "route",
                label: t("import.route"),
                content: (
                  <>
                    <SelectField
                      id="import-pool"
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
                    <TextField
                      name="host"
                      label={t("routes.host")}
                      hint={t("import.hostHint")}
                    />
                    <AccessFields directories={directories} />
                  </>
                ),
              },
            ]}
          />
        )}
        {writable && (
          <CreateDialog
            trigger={t("apis.new")}
            title={t("apis.new")}
            action={createApi.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
            />
          </CreateDialog>
        )}
      </PageHeader>
      <SearchBar
        placeholder={t("search.table")}
        value={q}
        reload={t("search.reload")}
      />
      <PagedTable
        paged={{ page, params: { q } }}
        columns={[
          t("common.name"),
          t("versions.title"),
          t("nav.routes"),
          t("apis.validation"),
          "",
        ]}
        empty={t("apis.empty")}
        rows={apis
          .filter((a) => matches(q, a.name))
          .map((a) => [
            <Link
              key="n"
              href={`/t/${tenant}/apis/${a.id}`}
              className="font-medium text-kumo-link hover:underline"
            >
              {a.name}
            </Link>,
            <RefList key="v">
              {a.versions.map((v) => (
                <RefBadge key={v.name} href={`/t/${tenant}/apis/${a.id}`}>
                  {`v${v.name} · ${t(`versions.status.${liveStatus(v, now)}`)}`}
                </RefBadge>
              ))}
            </RefList>,
            <RefList key="r">
              {routes
                .filter((r) => r.api_id === a.id)
                .map((r) => (
                  <RefBadge
                    key={r.id}
                    href={`/t/${tenant}/routes?q=${encodeURIComponent(r.prefix)}`}
                    mono
                  >
                    {(r.host ?? "") + r.prefix}
                  </RefBadge>
                ))}
            </RefList>,
            a.schema ? (
              <span key="v" className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={a.schema.mode === "block" ? "default" : "secondary"}
                >
                  {t(`waf.${a.schema.mode}`)}
                </Badge>
                <span className="text-muted-foreground">
                  {[
                    a.schema.document.info?.title,
                    a.schema.document.info?.version,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                </span>
              </span>
            ) : (
              <span key="v" className="text-muted-foreground">
                {t("apis.noSchema")}
              </span>
            ),
            writable ? (
              <span key="d" className="flex justify-end gap-2">
                <CreateDialog
                  icon={<FileUpIcon />}
                  trigger={
                    a.schema ? t("apis.replaceSchema") : t("apis.addSchema")
                  }
                  title={`${t("apis.addSchema")}: ${a.name}`}
                  description={t("apis.schemaHint")}
                  action={setApiSchema.bind(null, tenant, a.id)}
                  submit={t("common.save")}
                >
                  <SchemaFields id={a.id} mode={a.schema?.mode} />
                </CreateDialog>
                {a.schema && (
                  <ActionForm
                    action={deleteApiSchema.bind(null, tenant, a.id)}
                    submit={t("apis.removeSchema")}
                    icon={<FileXIcon />}
                  />
                )}
                <ActionForm
                  action={deleteApi.bind(null, tenant, a.id)}
                  submit={t("common.delete")}
                  icon={<Trash2Icon />}
                />
              </span>
            ) : null,
          ])}
      />
    </>
  )
}
