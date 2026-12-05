import type { Metadata } from "next"

import { DataTable } from "@/components/app/data-table"
import { SectionCard } from "@/components/app/section-card"
import { PageHeader } from "@/components/opngw/page-header"
import { load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import type { BrowserLimits } from "@/lib/types"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("browser.title") }
}

const LIMITS = [
  "max_concurrent_sessions",
  "new_sessions_per_minute",
  "max_keep_alive_ms",
  "quick_actions_per_minute",
] as const

const MANIFEST = `resources:
  browser: { kind: browser }`

/**
 * Browser Run (ADR-0130): the tenant's limits for headless Chromium sessions of `browser`
 * bindings. The installation's operators set them through the API; the page only shows them.
 */
export default async function BrowserPage({
  params,
}: {
  params: Promise<{ tenant: string }>
}) {
  const { tenant } = await params
  const [t, locale, limits] = await Promise.all([
    getT(),
    getLocale(),
    load<BrowserLimits>(`/tenants/${tenant}/browser/limits`),
  ])
  const number = new Intl.NumberFormat(locale)
  return (
    <>
      <PageHeader title={t("browser.title")} description={t("browser.hint")} />
      <SectionCard
        title={t("browser.limits")}
        description={t("browser.limitsHint")}
        flush
      >
        <DataTable
          bare
          id="browser-limits"
          columns={[
            { id: "limit", header: t("browser.limit") },
            { id: "value", header: t("browser.value") },
          ]}
          empty="–"
          rows={LIMITS.map((name) => ({
            id: name,
            cells: {
              limit: t(`browser.${name}`),
              value: (
                <span className="tabular-nums">
                  {name === "max_keep_alive_ms"
                    ? t("browser.seconds", {
                        seconds: number.format(limits[name] / 1000),
                      })
                    : number.format(limits[name])}
                </span>
              ),
            },
          }))}
        />
      </SectionCard>
      <SectionCard
        title={t("browser.usage")}
        description={t("browser.usageHint")}
      >
        <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">
          {MANIFEST}
        </pre>
      </SectionCard>
    </>
  )
}
