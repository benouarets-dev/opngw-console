import { CircleAlertIcon } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { Pager } from "@/components/app/pager"
import { SectionCard } from "@/components/app/section-card"
import { PageHeader } from "@/components/opngw/page-header"
import {
  type SqlResult,
  SqlResultTable,
  type SqlValue,
} from "@/components/opngw/sql-result"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import {
  hasOwnLimit,
  queryAnalyticsEngine,
  SQL_PAGE_SIZE,
} from "@/lib/analytics-engine"
import { getT } from "@/lib/i18n/server"
import { pageOf } from "@/lib/paging"
import type { AnalyticsEngineJson } from "@/lib/types"

import { sqlHref } from "../links"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("analytics.sqlTitle") }
}

/** A value of the JSON answer as the result table shows it. */
function cell(value: unknown): SqlValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value
  }
  if (value === undefined) return null
  return typeof value === "object" ? (value as SqlValue) : String(value)
}

/** The JSON answer in the shape of the console's SQL result table. */
function table(json: AnalyticsEngineJson): SqlResult {
  return {
    columns: json.meta.map((m) => ({ name: m.name, type: m.type })),
    rows: json.data.map((row) => json.meta.map((m) => cell(row[m.name]))),
    row_count: json.rows,
    truncated: false,
    command: "SELECT",
    changes: 0,
    duration_ms: 0,
  }
}

/**
 * The Analytics Engine SQL API (opngw ADR-0140) in the console: the statement lives in `?q=` so a
 * result can be shared, the page runs it on the server and pages statements without their own
 * LIMIT through `?page=`.
 */
export default async function AnalyticsSqlPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const sql = query.q?.trim() ?? ""
  const page = pageOf(query.page)
  const [t, answer] = await Promise.all([
    getT(),
    sql ? queryAnalyticsEngine(tenant, sql, page) : null,
  ])
  return (
    <>
      <PageHeader
        title={t("analytics.sqlTitle")}
        description={t("analytics.sqlHint")}
      />
      <SectionCard
        title={t("analytics.statement")}
        description={
          <>
            {t("analytics.statementHint")}{" "}
            <Link
              href={sqlHref(tenant, undefined, "SHOW TABLES")}
              className="underline underline-offset-4"
            >
              SHOW TABLES
            </Link>
          </>
        }
      >
        <form method="get" className="flex flex-col gap-3">
          <Field>
            <FieldLabel htmlFor="q" className="sr-only">
              {t("analytics.statement")}
            </FieldLabel>
            <Textarea
              id="q"
              name="q"
              defaultValue={sql}
              rows={6}
              required
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              placeholder="SELECT blob1, count() FROM my_dataset GROUP BY blob1"
              className="font-mono text-sm"
            />
            <FieldDescription>{t("analytics.columnsHint")}</FieldDescription>
          </Field>
          <div className="flex justify-end">
            <Button type="submit">{t("editor.run")}</Button>
          </div>
        </form>
      </SectionCard>
      {answer?.kind === "error" && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>
            {t("editor.sqlError")} ({answer.status})
          </AlertTitle>
          <AlertDescription className="font-mono text-xs whitespace-pre-wrap">
            {answer.message}
          </AlertDescription>
        </Alert>
      )}
      {answer?.kind === "text" && (
        <SectionCard title={t("analytics.result")}>
          <pre className="max-h-[32rem] overflow-auto rounded-md bg-muted p-3 font-mono text-xs">
            {answer.text}
          </pre>
        </SectionCard>
      )}
      {answer?.kind === "json" && (
        <SectionCard
          title={t("analytics.result")}
          description={t("editor.rows", {
            count: String(answer.result.rows),
          })}
          flush
          footer={
            hasOwnLimit(sql) ? undefined : (
              <Pager
                page={page}
                size={SQL_PAGE_SIZE}
                total={answer.rowsBeforeLimit ?? answer.result.rows}
                params={{ q: sql }}
              />
            )
          }
        >
          <SqlResultTable
            result={table(answer.result)}
            empty={t("editor.noRows")}
            types
            sortLabel={t("editor.sort")}
          />
        </SectionCard>
      )}
    </>
  )
}
