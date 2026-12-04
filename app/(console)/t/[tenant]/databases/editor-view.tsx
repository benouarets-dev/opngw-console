import { AlertCircleIcon, RefreshCwIcon, TerminalIcon } from "lucide-react"
import Link from "next/link"

import { SqlEditor } from "@/components/app/sql-editor"
import {
  DataBrowser,
  IconLink,
  TableStructure,
} from "@/components/opngw/data-browser"
import { DatabaseExplorer } from "@/components/opngw/database-explorer"
import type { SqlQueryAction } from "@/components/opngw/sql-editor"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { oneOf } from "@/lib/list"
import { pageOf } from "@/lib/paging"
import type { EditorResult, EditorTable, EditorTableDetail } from "@/lib/types"

/** Rows per page when browsing a table. */
const PER_PAGE = 50

const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`

/** Loads one editor resource; API errors become a message instead of an error page. */
async function attempt<T>(
  path: string
): Promise<
  { data: T; error?: undefined } | { data?: undefined; error: ApiError }
> {
  try {
    return { data: await load<T>(path) }
  } catch (error) {
    if (error instanceof ApiError) return { error }
    throw error
  }
}

/**
 * The database editor (ADR-0083) for a SQLite database or a PostgreSQL instance: schemas and
 * tables on the left, a table's rows or columns or the SQL console on the right. It fills the
 * content area edge to edge below the top bar like the log explorer; the URL holds the schema,
 * table, view and page.
 */
export async function EditorView({
  kind,
  api,
  name,
  detailHref,
  editorHref,
  query,
  deploy,
  action,
}: {
  kind: "sqlite" | "postgres"
  /** The editor's API path, e.g. `/tenants/{t}/postgres/{id}/editor`. */
  api: string
  name: string
  detailHref: string
  editorHref: string
  query: { schema?: string; table?: string; view?: string; page?: string }
  /** May write and use the owner role. */
  deploy: boolean
  action: SqlQueryAction
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const schemas = await attempt<{ schemas: string[] }>(`${api}/schemas`)
  const list = schemas.data?.schemas ?? []
  const schema =
    query.schema && list.includes(query.schema)
      ? query.schema
      : list.includes("public")
        ? "public"
        : (list[0] ?? "main")
  const tables = schemas.data
    ? await attempt<{ tables: EditorTable[] }>(
        `${api}/tables?schema=${encodeURIComponent(schema)}`
      )
    : undefined
  const table = tables?.data?.tables.find((t) => t.name === query.table)
  const view =
    oneOf(["rows", "structure", "sql"] as const, query.view) ??
    (table ? "rows" : "sql")
  const page = pageOf(query.page)
  const href = (change: {
    schema?: string
    table?: string
    view?: string
    page?: number
  }) => {
    const next = new URLSearchParams()
    const s = "schema" in change ? change.schema : schema
    if (s && s !== "public" && s !== "main") next.set("schema", s)
    const tb = "table" in change ? change.table : table?.name
    if (tb) next.set("table", tb)
    if (change.view) next.set("view", change.view)
    if (change.page && change.page > 1) next.set("page", String(change.page))
    const qs = next.toString()
    return qs ? `${editorHref}?${qs}` : editorHref
  }
  const tablePath = table
    ? `${api}/tables/${encodeURIComponent(table.schema)}/${encodeURIComponent(table.name)}`
    : ""
  const qualified = table
    ? kind === "postgres"
      ? `${quoted(table.schema)}.${quoted(table.name)}`
      : quoted(table.name)
    : ""
  const failure = schemas.error ?? tables?.error
  const tabs = (["rows", "structure"] as const).map((v) => ({
    value: v,
    label: v === "rows" ? t("editor.data") : t("editor.structure"),
    href: href({ view: v === "rows" ? undefined : v }),
    current: view === v,
  }))

  return (
    <DatabaseExplorer
      className="-mx-4 -my-8 lg:-mx-8 lg:-my-10"
      name={name}
      backHref={detailHref}
      linkAs={Link}
      labels={{
        back: t("common.back"),
        browser: t("editor.browser"),
        schemas: t("editor.schemas"),
        tables: t("editor.tables"),
        noTables: t("editor.noTables"),
        sql: t("editor.sql"),
      }}
      schemas={list.map((s) => ({
        name: s,
        href: href({ schema: s, table: undefined }),
        current: s === schema,
      }))}
      sqlHref={href({ view: "sql" })}
      sqlActive={view === "sql"}
      tables={tables?.data?.tables.map((entry) => ({
        name: entry.name,
        kind: entry.kind,
        href: href({ table: entry.name }),
        active: view !== "sql" && entry.name === table?.name,
      }))}
      table={
        view === "sql" || !table
          ? undefined
          : {
              label: `${kind === "postgres" ? `${table.schema}.` : ""}${table.name}`,
              kind: table.kind,
              kindLabel: t(`editor.kind.${table.kind}`),
            }
      }
      tabs={tabs}
      actions={
        view !== "sql" && (
          <>
            {table && (
              <IconLink
                href={href({ view: "sql" })}
                label={t("editor.querySql")}
                linkAs={Link}
              >
                <TerminalIcon />
              </IconLink>
            )}
            <IconLink
              href={href({ view, page })}
              label={t("logs.refresh")}
              linkAs={Link}
            >
              <RefreshCwIcon />
            </IconLink>
          </>
        )
      }
    >
      {failure ? (
        <div className="p-3">
          <LoadError error={failure} />
        </div>
      ) : view === "sql" || !table ? (
        <SqlEditor
          key={`${schema}.${table?.name ?? ""}`}
          action={action}
          initialSql={table ? `SELECT * FROM ${qualified} LIMIT 100;` : ""}
          roles={kind === "postgres"}
          deploy={deploy}
        />
      ) : view === "structure" ? (
        <Structure path={tablePath} />
      ) : (
        <Rows path={tablePath} />
      )}
    </DatabaseExplorer>
  )

  async function Structure({ path }: { path: string }) {
    const detail = await attempt<EditorTableDetail>(path)
    if (detail.error) {
      return (
        <div className="p-3">
          <LoadError error={detail.error} />
        </div>
      )
    }
    return (
      <TableStructure
        id="editor-structure"
        columns={detail.data.columns}
        labels={{
          name: t("common.name"),
          type: t("editor.type"),
          nullable: t("editor.nullable"),
          default: t("editor.default"),
          primaryKey: t("editor.primaryKey"),
          noColumns: t("editor.noColumns"),
          yes: t("editor.yes"),
          no: t("editor.no"),
        }}
      />
    )
  }

  async function Rows({ path }: { path: string }) {
    const rows = await attempt<EditorResult>(
      `${path}/rows?page=${page}&per_page=${PER_PAGE}`
    )
    if (rows.error) {
      return (
        <div className="p-3">
          <LoadError error={rows.error} />
        </div>
      )
    }
    return (
      <DataBrowser
        result={rows.data}
        page={page}
        perPage={PER_PAGE}
        pageHref={(p) => href({ view: undefined, page: p })}
        locale={locale}
        linkAs={Link}
        labels={{
          range: t("editor.range"),
          rows: t("editor.rows"),
          previous: t("editor.previous"),
          next: t("editor.next"),
          noRows: t("editor.noRows"),
          noMoreRows: t("editor.noMoreRows"),
          sort: t("editor.sort"),
        }}
      />
    )
  }

  function LoadError({ error }: { error: ApiError }) {
    return (
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>
          {error.code === "not_running"
            ? t("editor.notRunning")
            : error.code === "unavailable"
              ? t("editor.unavailable")
              : t("editor.failed")}
        </AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
      </Alert>
    )
  }
}
