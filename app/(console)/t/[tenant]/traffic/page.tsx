import type { Metadata } from "next"
import Link from "next/link"

import { ActionForm } from "@/components/action-form"
import { DataTable } from "@/components/data-table"
import { NativeSelect } from "@/components/native-select"
import { ShareBar } from "@/components/analytics/share-bar"
import { TopList } from "@/components/analytics/top-list"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { percentileMs, statusShares, topBy } from "@/lib/analytics"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { getTenant } from "@/lib/session"
import type { ApiKey, TrafficEntry } from "@/lib/types"

import { eraseCredentialData } from "../actions"

export const metadata: Metadata = { title: "Traffic log" }

const PAGE = 100
const FILTERS = [
  "status",
  "route",
  "request_id",
  "credential",
  "before_at",
] as const

const STATUS_VARIANT: Record<
  number,
  "default" | "secondary" | "outline" | "destructive"
> = { 2: "secondary", 3: "outline", 4: "outline", 5: "destructive" }

/**
 * Traffic log of the tenant (ADR-0036): newest requests first, filtered through the URL (a plain
 * GET form), so a filtered view can be shared.
 */
export default async function TrafficPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<Partial<Record<(typeof FILTERS)[number], string>>>
}) {
  const [{ tenant }, filter] = await Promise.all([params, searchParams])
  const { entry } = await getTenant(tenant)
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const query = new URLSearchParams({ limit: String(PAGE) })
  for (const key of FILTERS) {
    const value = filter[key]?.trim()
    if (value) query.set(key, value)
  }
  // Auditors read logs but not the configuration: they see key ids instead of names.
  const [entries, keys] = await Promise.all([
    load<TrafficEntry[]>(`/tenants/${tenant}/traffic?${query}`),
    entry.role === "auditor"
      ? Promise.resolve([] as ApiKey[])
      : load<ApiKey[]>(`/tenants/${tenant}/api-keys`),
  ])
  const keyName = new Map(keys.map((k) => [k.id, k.name]))
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  })
  const ms = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const older = new URLSearchParams(query)
  older.delete("limit")
  const last = entries.at(-1)
  // A time cursor: ids of different gateways (data regions, ADR-0042) are not comparable.
  if (last) older.set("before_at", String(Date.parse(last.at)))
  const filtered = FILTERS.some((k) => k !== "before_at" && filter[k]?.trim())
  // Summaries of the entries on this page (the newest first), linking into filtered views.
  const link = (key: string, value: string) => {
    const next = new URLSearchParams(query)
    next.delete("limit")
    next.delete("before_at")
    next.set(key, value)
    return `/t/${tenant}/traffic?${next}`
  }
  const count = new Intl.NumberFormat(locale)
  const shares = statusShares(entries, (status) => link("status", status))
  const routes = topBy(entries, (e) => e.route, {
    format: (n) => count.format(n),
    href: (route) => link("route", route),
  })
  const clients = topBy(entries, (e) => e.client, {
    format: (n) => count.format(n),
  })
  const durations = entries.map((e) => e.duration_us)
  const p50 = percentileMs(durations, 50)
  const p95 = percentileMs(durations, 95)
  return (
    <>
      <PageHeader title={t("traffic.title")} description={t("traffic.hint")}>
        {/* Erasure on request of the person a key belongs to; the filtered log is the export. */}
        {entry.role === "admin" && filter.credential?.trim() && (
          <ActionForm
            action={eraseCredentialData.bind(
              null,
              tenant,
              filter.credential.trim()
            )}
            submit={t("apiKeys.eraseData")}
            confirm={t("apiKeys.eraseConfirm")}
            variant="outline"
          />
        )}
      </PageHeader>
      {entries.length > 0 && (
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-muted-foreground">
                {t("traffic.summary", { count: count.format(entries.length) })}
              </h2>
              <span className="text-sm text-muted-foreground tabular-nums">
                p50 {p50 === null ? "–" : `${ms.format(p50)} ms`} · p95{" "}
                {p95 === null ? "–" : `${ms.format(p95)} ms`}
              </span>
            </div>
            <ShareBar
              shares={shares}
              format={(n, share) =>
                `${count.format(n)} · ${new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(share)}`
              }
            />
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            <TopList title={t("traffic.topRoutes")} rows={routes} empty="–" />
            <TopList title={t("traffic.topClients")} rows={clients} empty="–" />
          </div>
        </div>
      )}
      <form
        key={query.toString()}
        className="flex flex-wrap items-end gap-3"
        action=""
      >
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("traffic.status")}
          <NativeSelect name="status" defaultValue={filter.status ?? ""}>
            <option value="">{t("traffic.allStatuses")}</option>
            {["2xx", "3xx", "4xx", "5xx"].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("traffic.route")}
          <Input
            name="route"
            defaultValue={filter.route ?? ""}
            placeholder="api.example.com/orders"
            className="w-56"
          />
        </label>
        {keys.length > 0 && (
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("traffic.credential")}
            <NativeSelect
              name="credential"
              defaultValue={filter.credential ?? ""}
            >
              <option value="">{t("traffic.allCredentials")}</option>
              {keys.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </NativeSelect>
          </label>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("traffic.requestId")}
          <Input
            name="request_id"
            defaultValue={filter.request_id ?? ""}
            className="w-80 font-mono text-xs"
          />
        </label>
        <Button type="submit" variant="outline">
          {t("traffic.filter")}
        </Button>
        {filtered && (
          <Button variant="ghost" render={<Link href="?" />}>
            {t("traffic.reset")}
          </Button>
        )}
      </form>
      <DataTable
        columns={[
          t("traffic.at"),
          t("traffic.status"),
          t("traffic.request"),
          t("traffic.duration"),
          t("traffic.caller"),
          t("traffic.client"),
          t("traffic.upstream"),
          t("traffic.requestId"),
        ]}
        empty={t("traffic.empty")}
        rows={entries.map((e) => [
          <span key="t" className="whitespace-nowrap">
            {date.format(new Date(e.at))}
          </span>,
          <Badge
            key="s"
            variant={STATUS_VARIANT[Math.floor(e.status / 100)] ?? "outline"}
          >
            {e.status}
          </Badge>,
          <span key="r" className="text-xs whitespace-nowrap">
            <span className="text-muted-foreground">{e.method}</span>{" "}
            <code>{e.route}</code>
          </span>,
          <span key="d" className="whitespace-nowrap tabular-nums">
            {`${ms.format(e.duration_us / 1000)} ms`}
          </span>,
          e.credential ? (
            <span key="c" className="flex flex-col">
              {e.auth === "api_key" && keyName.has(e.credential) && (
                <span>{keyName.get(e.credential)}</span>
              )}
              <code className="text-xs text-muted-foreground">
                {e.credential}
              </code>
            </span>
          ) : (
            <span key="c" className="text-muted-foreground">
              {t("traffic.none")}
            </span>
          ),
          <code key="n" className="text-xs">
            {e.client}
          </code>,
          e.upstream ? (
            <code key="u" className="text-xs">
              {e.upstream}
            </code>
          ) : (
            "–"
          ),
          <Link
            key="i"
            href={`?request_id=${encodeURIComponent(e.request_id)}`}
            className="font-mono text-xs text-muted-foreground hover:underline"
            title={e.request_id}
          >
            {e.request_id.slice(-12)}
          </Link>,
        ])}
      />
      {entries.length === PAGE && (
        <Button
          variant="outline"
          className="self-start"
          render={<Link href={`?${older}`} />}
        >
          {t("traffic.older")}
        </Button>
      )}
    </>
  )
}
