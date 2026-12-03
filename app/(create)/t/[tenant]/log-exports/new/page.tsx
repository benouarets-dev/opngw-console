import { notFound } from "next/navigation"

import { CreateFlow } from "@/components/page/create-flow"
import { CheckboxField, SelectField, TextField } from "@/components/page/fields"
import { getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"

import { createLogExport } from "@/app/(console)/t/[tenant]/actions"

const KINDS = ["webhook", "syslog", "otlp"] as const
const STREAMS = ["traffic", "security_events", "audit"] as const

/** A new destination for the tenant's logs (ADR-0040). Tenant admins only. */
export default async function NewLogExportPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [{ organization, entry }, t] = await Promise.all([
    getTenant(tenant),
    getT(),
  ])
  if (entry.role !== "admin") notFound()
  return (
    <CreateFlow
      title={t("exports.new")}
      description={t("exports.newHint")}
      context={`${organization.name} · ${entry.tenant.name}`}
      action={createLogExport.bind(null, tenant)}
      submit={t("common.create")}
      cancelHref={`/t/${tenant}/log-exports`}
      steps={[
        {
          value: "destination",
          label: t("exports.endpoint"),
          content: (
            <>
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
                description={t("exports.kindHint")}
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
                description={t("exports.endpointHint")}
                required
                placeholder="https://logs.example.com/opngw"
              />
            </>
          ),
        },
        {
          value: "streams",
          label: t("exports.streams"),
          content: STREAMS.map((s) => (
            <CheckboxField
              key={s}
              id={`stream-${s}`}
              name="streams"
              value={s}
              defaultChecked={s === "traffic"}
              label={t(`exports.stream.${s}`)}
            />
          )),
        },
        {
          value: "token",
          label: t("exports.token"),
          content: (
            <TextField
              name="token"
              type="password"
              label={t("exports.token")}
              description={t("exports.tokenHint")}
              autoComplete="off"
            />
          ),
        },
      ]}
    />
  )
}
