import { PowerIcon, SendIcon, Trash2Icon } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/action-form"
import { CreateDialog } from "@/components/create-dialog"
import { DataTable } from "@/components/data-table"
import { CheckboxField, SelectField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { LogExport } from "@/lib/types"

import {
  createLogExport,
  deleteLogExport,
  setLogExportEnabled,
} from "../actions"

export const metadata: Metadata = { title: "Log export" }

const KINDS = ["webhook", "syslog", "otlp"] as const
const STREAMS = ["traffic", "security_events", "audit"] as const

/**
 * Destinations that receive the tenant's logs (ADR-0040): webhooks, syslog and OpenTelemetry
 * collectors, with their delivery status. Tenant admins only: logs leave the installation.
 */
export default async function LogExportsPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const { entry } = await getTenant(tenant)
  if (entry.role !== "admin") notFound()
  const [t, locale, exports] = await Promise.all([
    getT(),
    getLocale(),
    load<LogExport[]>(`/tenants/${tenant}/log-exports`),
  ])
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  return (
    <>
      <PageHeader
        icon={SendIcon}
        title={t("exports.title")}
        description={t("exports.hint")}
      >
        <CreateDialog
          trigger={t("exports.new")}
          title={t("exports.new")}
          description={t("exports.newHint")}
          action={createLogExport.bind(null, tenant)}
          submit={t("common.create")}
        >
          <TextField
            name="name"
            label={t("common.name")}
            required
            maxLength={100}
            placeholder="SIEM"
          />
          <SelectField
            name="kind"
            label={t("exports.kind")}
            hint={t("exports.kindHint")}
            defaultValue="webhook"
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`exports.kind.${k}`)}
              </option>
            ))}
          </SelectField>
          <TextField
            name="endpoint"
            label={t("exports.endpoint")}
            hint={t("exports.endpointHint")}
            required
            placeholder="https://logs.example.com/opngw"
          />
          {STREAMS.map((s) => (
            <CheckboxField
              key={s}
              id={`stream-${s}`}
              name="streams"
              value={s}
              defaultChecked={s === "traffic"}
              label={t(`exports.stream.${s}`)}
            />
          ))}
          <TextField
            name="token"
            type="password"
            label={t("exports.token")}
            hint={t("exports.tokenHint")}
            autoComplete="off"
          />
        </CreateDialog>
      </PageHeader>
      <DataTable
        columns={[
          t("common.name"),
          t("exports.kind"),
          t("exports.streams"),
          t("exports.status"),
          "",
        ]}
        empty={t("exports.empty")}
        rows={exports.map((e) => [
          <span key="n" className="flex flex-col">
            <span className="font-medium">{e.name}</span>
            <code className="text-xs text-muted-foreground">{e.endpoint}</code>
          </span>,
          t(`exports.kind.${e.kind}`),
          <span key="s" className="flex flex-wrap gap-1">
            {e.streams.map((s) => (
              <Badge key={s} variant="outline">
                {t(`exports.stream.${s}`)}
              </Badge>
            ))}
          </span>,
          <span key="st" className="flex flex-col gap-1 text-xs">
            {!e.enabled ? (
              <Badge variant="outline">{t("exports.paused")}</Badge>
            ) : e.last_error ? (
              <Badge variant="destructive">{t("exports.failing")}</Badge>
            ) : (
              <Badge variant="secondary">{t("exports.active")}</Badge>
            )}
            {e.last_error && (
              <span
                className="max-w-64 truncate text-destructive"
                title={e.last_error}
              >
                {e.last_error}
              </span>
            )}
            <span className="text-muted-foreground">
              {e.last_success_at
                ? t("exports.lastSuccess", {
                    at: date.format(new Date(e.last_success_at)),
                  })
                : t("exports.nothingSent")}
            </span>
          </span>,
          <div key="x" className="flex justify-end gap-1">
            <ActionForm
              action={setLogExportEnabled.bind(null, tenant, e.id, !e.enabled)}
              submit={e.enabled ? t("exports.pause") : t("exports.resume")}
              icon={<PowerIcon />}
            />
            <ActionForm
              action={deleteLogExport.bind(null, tenant, e.id)}
              submit={t("common.delete")}
              confirm={t("exports.deleteConfirm")}
              icon={<Trash2Icon />}
            />
          </div>,
        ])}
      />
    </>
  )
}
