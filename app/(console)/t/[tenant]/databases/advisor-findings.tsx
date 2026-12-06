import { AlertCircleIcon, ShieldCheckIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { DataTable } from "@/components/app/data-table"
import { LinkTabs } from "@/components/app/link-tabs"
import { Pager } from "@/components/app/pager"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ApiError, load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { PAGE_SIZE, pageOf } from "@/lib/paging"
import type { AdvisorFinding } from "@/lib/types"

const TONE: Record<AdvisorFinding["level"], Tone> = {
  error: "danger",
  warn: "warning",
  info: "info",
}

const CATEGORIES = ["security", "performance"] as const

/**
 * The findings of the security and performance advisors (opngw ADR-0126 addendum) of a SQLite
 * database or a PostgreSQL instance, filtered by `?category=` and paged by `?page=`.
 */
export async function AdvisorFindings({
  api,
  category: rawCategory,
  page: rawPage,
}: {
  /** The control plane path of `…/advisors`. */
  api: string
  category: string | undefined
  page: string | undefined
}) {
  const t = await getT()
  const category = CATEGORIES.find((c) => c === rawCategory)
  const page = pageOf(rawPage)
  const query = new URLSearchParams({
    offset: String((page - 1) * PAGE_SIZE),
    limit: String(PAGE_SIZE),
  })
  if (category) query.set("category", category)
  let report: { findings: AdvisorFinding[]; total: number }
  try {
    report = await load(`${api}?${query}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound()
    if (error instanceof ApiError && error.status === 409) {
      return (
        <Alert>
          <AlertCircleIcon />
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )
    }
    throw error
  }
  const filter = (value: string | undefined) =>
    value ? `?category=${value}` : "?"
  return (
    <>
      <LinkTabs
        value={category ?? "all"}
        label={t("advisors.category")}
        tabs={[
          { value: "all", label: t("advisors.all"), href: filter(undefined) },
          ...CATEGORIES.map((c) => ({
            value: c,
            label: t(`advisors.${c}`),
            href: filter(c),
          })),
        ]}
      />
      <DataTable
        id="advisor-findings"
        columns={[
          { id: "level", header: t("advisors.level"), className: "w-0" },
          { id: "finding", header: t("advisors.finding") },
          { id: "object", header: t("advisors.object") },
          { id: "remediation", header: t("advisors.remediation") },
        ]}
        empty={t("advisors.none")}
        emptyIcon={ShieldCheckIcon}
        rows={report.findings.map((f, i) => ({
          id: `${i}:${f.name}:${f.schema}.${f.table}:${f.object ?? ""}`,
          cells: {
            level: (
              <StatusBadge tone={TONE[f.level]} icon>
                {t(`advisors.level.${f.level}`)}
              </StatusBadge>
            ),
            finding: (
              <div className="flex max-w-md flex-col gap-1 whitespace-normal">
                <span className="font-medium">{f.title}</span>
                <span className="text-muted-foreground">{f.detail}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {t(`advisors.${f.category}`)} · {f.name}
                </span>
              </div>
            ),
            object: (
              <code className="font-mono text-xs">
                {[f.schema, f.table, f.object].filter(Boolean).join(".")}
              </code>
            ),
            remediation: (
              <span className="block max-w-md whitespace-normal text-muted-foreground">
                {f.remediation}
              </span>
            ),
          },
        }))}
        footer={
          <Pager page={page} total={report.total} params={{ category }} />
        }
      />
    </>
  )
}
