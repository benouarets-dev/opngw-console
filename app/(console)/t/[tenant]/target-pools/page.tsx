import { ServerIcon, Trash2Icon } from "lucide-react"

import { ActionForm } from "@/components/action-form"
import { FormTagInput } from "@/components/form-controls"
import { PagedTable } from "@/components/paged-table"
import { RefBadge, RefList } from "@/components/ref-badge"
import { SearchBar } from "@/components/search-bar"
import { CreateDialog } from "@/components/create-dialog"
import { CheckboxField, SelectField, TextField } from "@/components/field"
import { PageHeader } from "@/components/page-header"
import { load } from "@/lib/control"
import { matches } from "@/lib/search"
import { getT } from "@/lib/i18n/server"
import { canWrite, getTenant } from "@/lib/session"
import type { Pool, Route } from "@/lib/types"

import { createPool, deletePool } from "../actions"

export default async function TargetPoolsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant }, { q, page }] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const t = await getT()
  const [pools, routes] = await Promise.all([
    load<Pool[]>(`/tenants/${tenant}/pools`),
    load<Route[]>(`/tenants/${tenant}/routes`),
  ])
  const base = `/t/${tenant}`
  const writable = canWrite(entry)
  return (
    <>
      <PageHeader
        icon={ServerIcon}
        title={t("targets.title")}
        description={t("targets.hint")}
      >
        {writable && (
          <CreateDialog
            trigger={t("targets.new")}
            title={t("targets.new")}
            action={createPool.bind(null, tenant)}
            submit={t("common.create")}
          >
            <TextField
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
            />
            <FormTagInput
              name="targets"
              label={t("targets.targets")}
              description={t("targets.targetsHint")}
              placeholder="10.0.0.10:8080"
            />
            <TextField
              name="health_path"
              label={t("targets.healthPath")}
              hint={t("targets.healthHint")}
              placeholder="/healthz"
            />
            <CheckboxField name="tls" label={t("targets.tls")} />
            <SelectField
              name="protocol"
              label={t("protocol.label")}
              hint={t("protocol.hint")}
              defaultValue="http1"
            >
              <option value="http1">{t("protocol.http1")}</option>
              <option value="http2">{t("protocol.http2")}</option>
            </SelectField>
            <CheckboxField name="breaker" label={t("breaker.enable")} />
            <div className="grid grid-cols-2 gap-3">
              <TextField
                fieldClassName="min-w-0"
                name="breaker_failures"
                type="number"
                min={1}
                max={100}
                label={t("breaker.failures")}
                placeholder="5"
              />
              <TextField
                fieldClassName="min-w-0"
                name="breaker_open_s"
                type="number"
                min={1}
                max={600}
                label={t("breaker.open")}
                placeholder="30"
              />
            </div>
            <p className="text-sm text-muted-foreground">{t("breaker.hint")}</p>
            <TextField
              name="slow_start_s"
              type="number"
              min={1}
              max={600}
              label={t("slowStart.label")}
              hint={t("slowStart.hint")}
              placeholder={t("common.off")}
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
          t("targets.targets"),
          t("targets.usedBy"),
          "mTLS",
          t("protocol.title"),
          t("targets.healthPath"),
          t("breaker.title"),
          t("slowStart.title"),
          t("targets.audience"),
          "",
        ]}
        empty={t("targets.empty")}
        rows={pools
          .filter((p) => matches(q, p.name, ...p.targets))
          .map((p) => [
            <span key="n" className="font-medium">
              {p.name}
            </span>,
            <RefList key="t">
              {p.targets.map((a) => (
                <RefBadge
                  key={a}
                  href={`${base}/targets?q=${encodeURIComponent(a)}`}
                  mono
                >
                  {a}
                </RefBadge>
              ))}
            </RefList>,
            <RefList key="r">
              {routes
                .filter((r) => r.pool_id === p.id)
                .map((r) => (
                  <RefBadge
                    key={r.id}
                    href={`${base}/routes?q=${encodeURIComponent(r.prefix)}`}
                    mono
                  >
                    {(r.host ?? "") + r.prefix}
                  </RefBadge>
                ))}
            </RefList>,
            p.tls ? t("common.yes") : t("common.no"),
            p.protocol === "http2" ? t("protocol.http2") : t("protocol.http1"),
            p.health_check?.path ?? t("common.none"),
            p.circuit_breaker
              ? t("breaker.short", {
                  failures: String(p.circuit_breaker.consecutive_failures),
                  seconds: String(p.circuit_breaker.open_ms / 1000),
                })
              : t("common.off"),
            p.slow_start_ms ? `${p.slow_start_ms / 1000} s` : t("common.off"),
            <code key="a" className="text-xs select-all">
              {p.id}
            </code>,
            writable ? (
              <ActionForm
                key="d"
                action={deletePool.bind(null, tenant, p.id)}
                submit={t("common.delete")}
                icon={<Trash2Icon />}
              />
            ) : null,
          ])}
      />
    </>
  )
}
