import type { Metadata } from "next"

import { ActionForm } from "@/components/page/action-form"
import { DataTable } from "@/components/page/data-table"
import { TextField } from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { SectionCard } from "@/components/page/section-card"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { AuditRecord, Retention } from "@/lib/types"

import { setRetention } from "../actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("retention.title") }
}

const KINDS = ["traffic_log", "security_events", "version_usage"] as const

/**
 * Retention periods of the tenant's operational data (ADR-0038) and the deletions of expired data,
 * read from the audit log where each one is recorded as evidence.
 */
export default async function RetentionPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const admin = entry.role === "admin"
  const [retention, deletions] = await Promise.all([
    load<Retention>(`/tenants/${tenant}/retention`),
    // Auditors and admins read the evidence; other roles see the periods only.
    admin || entry.role === "auditor"
      ? load<AuditRecord[]>(
          `/tenants/${tenant}/audit?action=retention.delete&newest=true&limit=100`
        )
      : Promise.resolve([] as AuditRecord[]),
  ])
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const number = new Intl.NumberFormat(locale)
  const fields = [
    ["traffic_days", retention.traffic_days, 1, 90],
    ["security_event_days", retention.security_event_days, 1, 365],
    ["usage_days", retention.usage_days, 30, 400],
  ] as const
  return (
    <>
      <PageHeader
        title={t("retention.title")}
        description={t("retention.hint")}
      />
      {admin ? (
        <ActionForm
          title={t("retention.periods")}
          description={t("retention.periodsHint")}
          action={setRetention.bind(null, tenant)}
          submit={t("common.save")}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {fields.map(([name, value, min, max]) => (
              <TextField
                key={name}
                name={name}
                type="number"
                label={t(`retention.${name}`)}
                description={t("retention.range", { min, max })}
                defaultValue={value}
                min={min}
                max={max}
                required
              />
            ))}
          </div>
        </ActionForm>
      ) : (
        <SectionCard
          title={t("retention.periods")}
          description={t("retention.periodsHint")}
          flush
        >
          <DataTable
            bare
            columns={[t("retention.data"), t("retention.days")]}
            empty="–"
            rows={fields.map(([name, value]) => [
              t(`retention.${name}`),
              <span key="v" className="tabular-nums">
                {value}
              </span>,
            ])}
          />
        </SectionCard>
      )}
      {(admin || entry.role === "auditor") && (
        <SectionCard
          title={t("retention.deletions")}
          description={t("retention.deletionsHint")}
          flush
        >
          <DataTable
            bare
            columns={[
              t("retention.at"),
              t("retention.kind"),
              t("retention.before"),
              t("retention.deleted"),
            ]}
            empty={t("retention.noDeletions")}
            rows={deletions.map((r) => {
              const after = (r.after ?? {}) as {
                kind?: string
                before?: string
                deleted?: number
              }
              const kind = KINDS.find((k) => k === after.kind)
              return [
                date.format(new Date(r.at)),
                kind ? t(`retention.kind.${kind}`) : (after.kind ?? "–"),
                <code key="b" className="font-mono text-xs">
                  {after.before ?? "–"}
                </code>,
                <span key="d" className="tabular-nums">
                  {number.format(after.deleted ?? 0)}
                </span>,
              ]
            })}
          />
        </SectionCard>
      )}
    </>
  )
}
