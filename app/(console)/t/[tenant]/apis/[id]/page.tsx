import {
  BoxesIcon,
  FileUpIcon,
  FileXIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/action-form"
import { SchemaFields } from "@/components/api-fields"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { SelectField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { RefBadge, RefList } from "@/components/ref-badge"
import { Badge } from "@/components/ui/badge"
import { VersionUsage } from "@/components/version-usage"
import { load } from "@/lib/control"
import { liveStatus } from "@/lib/versions"
import { getLocale, getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { Api, ApiUsage, Route, VersionStatus } from "@/lib/types"

import {
  createVersion,
  deleteVersion,
  deleteVersionSchema,
  setVersionSchema,
  updateVersion,
} from "../../actions"

export const metadata: Metadata = { title: "API" }

const STATUSES: VersionStatus[] = [
  "draft",
  "beta",
  "stable",
  "deprecated",
  "retired",
]

const VARIANT: Record<
  VersionStatus,
  "default" | "secondary" | "outline" | "destructive"
> = {
  draft: "outline",
  beta: "secondary",
  stable: "default",
  deprecated: "outline",
  retired: "destructive",
}

/** One API with its versions (lifecycle, sunset, migration link) and the routes of each. */
export default async function ApiPage({
  params,
}: {
  params: Promise<{ tenant: string; id: string }>
}) {
  const { tenant, id } = await params
  const [{ entry }, t, locale, apis, routes] = await Promise.all([
    getTenant(tenant),
    getT(),
    getLocale(),
    load<Api[]>(`/tenants/${tenant}/apis`),
    load<Route[]>(`/tenants/${tenant}/routes`),
  ])
  const api = apis.find((a) => a.id === id)
  if (!api) notFound()
  const usage = await load<ApiUsage>(
    `/tenants/${tenant}/apis/${id}/usage?days=30`
  )
  const writable = canWrite(entry)
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now()
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })
  const statusOptions = STATUSES.map((s) => (
    <option key={s} value={s}>
      {t(`versions.status.${s}`)}
    </option>
  ))
  return (
    <>
      <PageHeader
        icon={BoxesIcon}
        title={api.name}
        description={t("versions.hint")}
      >
        {writable && (
          <CreateDialog
            trigger={t("versions.new")}
            title={t("versions.new")}
            description={t("versions.hint")}
            action={createVersion.bind(null, tenant, api.id)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("versions.name")}
              hint={t("versions.nameHint")}
              required
              pattern="[a-z0-9][a-z0-9.\-]{0,31}"
              placeholder="2"
            />
            <SelectField
              name="status"
              label={t("versions.status")}
              hint={t("versions.statusHint")}
              defaultValue="draft"
            >
              {statusOptions}
            </SelectField>
          </CreateDialog>
        )}
      </PageHeader>
      <DataTable
        columns={[
          t("versions.name"),
          t("versions.status"),
          t("versions.routes"),
          t("apis.validation"),
          t("versions.sunset"),
          t("versions.link"),
          "",
        ]}
        empty={t("versions.empty")}
        rows={api.versions.map((v) => [
          <code key="n" className="font-medium">
            v{v.name}
          </code>,
          liveStatus(v, now) === v.status ? (
            <Badge key="s" variant={VARIANT[v.status]}>
              {t(`versions.status.${v.status}`)}
            </Badge>
          ) : (
            <span key="s" className="flex flex-col items-start gap-1">
              <Badge variant={VARIANT.retired}>
                {t("versions.status.retired")}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {t("versions.sunsetPassed")}
              </span>
            </span>
          ),
          <RefList key="r">
            {routes
              .filter((r) => r.api_id === api.id && r.version === v.name)
              .map((r) => (
                <RefBadge
                  key={r.id}
                  href={`/t/${tenant}/routes?q=${encodeURIComponent(r.prefix)}`}
                  mono
                >
                  {`/v${v.name}${r.prefix === "/" ? "" : r.prefix}`}
                </RefBadge>
              ))}
          </RefList>,
          v.schema ? (
            <span key="d" className="flex flex-wrap items-center gap-2">
              <Badge
                variant={v.schema.mode === "block" ? "default" : "secondary"}
              >
                {t(`waf.${v.schema.mode}`)}
              </Badge>
              <span className="text-muted-foreground">
                {[
                  v.schema.document.info?.title,
                  v.schema.document.info?.version,
                ]
                  .filter(Boolean)
                  .join(" ")}
              </span>
            </span>
          ) : (
            <span key="d" className="text-muted-foreground">
              {api.schema ? t("versions.apiSchema") : t("apis.noSchema")}
            </span>
          ),
          v.sunset_at ? date.format(new Date(v.sunset_at)) : "–",
          v.link ? (
            <a
              key="l"
              href={v.link}
              className="text-kumo-link hover:underline"
              rel="noreferrer"
              target="_blank"
            >
              {new URL(v.link).host}
            </a>
          ) : (
            "–"
          ),
          writable ? (
            <div key="a" className="flex justify-end gap-1">
              <CreateDialog
                icon={<PencilIcon />}
                trigger={t("versions.change")}
                title={`${api.name} v${v.name}`}
                description={t("versions.statusHint")}
                action={updateVersion.bind(null, tenant, api.id, v.name)}
                submit={t("common.save")}
              >
                <SelectField
                  name="status"
                  label={t("versions.status")}
                  defaultValue={v.status}
                >
                  {statusOptions}
                </SelectField>
                <TextField
                  name="sunset_at"
                  type="date"
                  label={t("versions.sunset")}
                  defaultValue={v.sunset_at?.slice(0, 10) ?? ""}
                />
                <TextField
                  name="link"
                  type="url"
                  label={t("versions.link")}
                  hint={t("versions.linkHint")}
                  defaultValue={v.link ?? ""}
                  placeholder="https://docs.example.com/migrate"
                />
              </CreateDialog>
              <CreateDialog
                icon={<FileUpIcon />}
                trigger={
                  v.schema ? t("apis.replaceSchema") : t("apis.addSchema")
                }
                title={`${t("apis.addSchema")}: ${api.name} v${v.name}`}
                description={t("versions.schemaHint")}
                action={setVersionSchema.bind(null, tenant, api.id, v.name)}
                submit={t("common.save")}
              >
                <SchemaFields id={v.name} mode={v.schema?.mode} />
              </CreateDialog>
              {v.schema && (
                <ActionForm
                  action={deleteVersionSchema.bind(
                    null,
                    tenant,
                    api.id,
                    v.name
                  )}
                  submit={t("apis.removeSchema")}
                  icon={<FileXIcon />}
                />
              )}
              <ActionForm
                action={deleteVersion.bind(null, tenant, api.id, v.name)}
                submit={t("common.delete")}
                icon={<Trash2Icon />}
              />
            </div>
          ) : null,
        ])}
      />
      {usage.versions.some((v) => v.requests > 0) && (
        <VersionUsage usage={usage} versions={api.versions} now={now} />
      )}
    </>
  )
}
