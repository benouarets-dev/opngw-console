import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ColumnsIcon,
  EyeIcon,
  KeyRoundIcon,
  RefreshCwIcon,
  TableIcon,
  TerminalIcon,
} from "lucide-react"
import Link from "next/link"

import { SqlConsole } from "@/components/data/sql-console"
import { SqlResultTable } from "@/components/data/sql-result"
import { ToolbarLink } from "@/components/logs/log-explorer"
import { DataTable } from "@/components/page/data-table"
import { NameCell } from "@/components/page/name-cell"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { ApiError, load } from "@/lib/control"
import { getLocale, getT } from "@/lib/i18n/server"
import { oneOf } from "@/lib/list"
import { pageOf } from "@/lib/paging"
import type {
  EditorQueryState,
  EditorResult,
  EditorTable,
  EditorTableDetail,
} from "@/lib/types"
import { cn } from "@/lib/utils"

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
  action: (
    state: EditorQueryState,
    formData: FormData
  ) => Promise<EditorQueryState>
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()])
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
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

  const panel = (
    <>
      <div className="flex h-11 shrink-0 items-center gap-1 border-b pr-3 pl-1.5">
        <ToolbarLink href={detailHref} label={t("common.back")}>
          <ArrowLeftIcon />
        </ToolbarLink>
        <span className="truncate text-sm font-medium">{name}</span>
      </div>
      {list.length > 1 && (
        <nav
          aria-label={t("editor.schemas")}
          className="flex flex-wrap gap-1 border-b p-3"
        >
          {list.map((s) => (
            <Link
              key={s}
              href={href({ schema: s, table: undefined })}
              aria-current={s === schema ? "page" : undefined}
              className={cn(
                "rounded-md border px-2 py-0.5 font-mono text-xs",
                s === schema
                  ? "border-foreground/30 bg-muted text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {s}
            </Link>
          ))}
        </nav>
      )}
      <nav
        aria-label={t("editor.tables")}
        className="flex flex-col gap-0.5 p-2"
      >
        <EditorLink
          href={href({ view: "sql" })}
          active={view === "sql"}
          icon={TerminalIcon}
        >
          {t("editor.sql")}
        </EditorLink>
        <span className="px-2 pt-3 pb-1 text-xs font-medium text-muted-foreground">
          {t("editor.tables")}
          {tables?.data && ` (${tables.data.tables.length})`}
        </span>
        {tables?.data?.tables.map((entry) => (
          <EditorLink
            key={entry.name}
            href={href({ table: entry.name })}
            active={view !== "sql" && entry.name === table?.name}
            icon={entry.kind.endsWith("view") ? EyeIcon : TableIcon}
          >
            {entry.name}
          </EditorLink>
        ))}
        {tables?.data?.tables.length === 0 && (
          <span className="px-2 py-1 text-sm text-muted-foreground">
            {t("editor.noTables")}
          </span>
        )}
      </nav>
    </>
  )

  return (
    <div className="-mx-4 -my-8 flex h-[calc(100svh-3.5rem)] min-h-0 flex-col md:flex-row lg:-mx-8 lg:-my-10">
      <aside
        aria-label={t("editor.browser")}
        className="flex max-h-[40svh] shrink-0 flex-col overflow-y-auto border-b md:max-h-none md:w-64 md:border-r md:border-b-0"
      >
        {panel}
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex h-11 shrink-0 items-center gap-3 border-b pr-2 pl-3">
          {view === "sql" || !table ? (
            <span className="text-sm font-medium">{t("editor.sql")}</span>
          ) : (
            <>
              <span className="truncate font-mono text-sm font-medium">
                {kind === "postgres" ? `${table.schema}.` : ""}
                {table.name}
              </span>
              {table.kind !== "table" && (
                <Badge variant="outline">
                  {t(`editor.kind.${table.kind}`)}
                </Badge>
              )}
              <nav className="flex items-center gap-1">
                {(["rows", "structure"] as const).map((v) => (
                  <Link
                    key={v}
                    href={href({ view: v === "rows" ? undefined : v })}
                    aria-current={view === v ? "page" : undefined}
                    className={cn(
                      "rounded-md px-2 py-1 text-sm",
                      view === v
                        ? "bg-muted font-medium text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {v === "rows" ? t("editor.data") : t("editor.structure")}
                  </Link>
                ))}
              </nav>
            </>
          )}
          <div className="ml-auto flex items-center">
            {table && view !== "sql" && (
              <ToolbarLink
                href={href({ view: "sql" })}
                label={t("editor.querySql")}
              >
                <TerminalIcon />
              </ToolbarLink>
            )}
            {view !== "sql" && (
              <ToolbarLink
                href={href({ view, page })}
                label={t("logs.refresh")}
              >
                <RefreshCwIcon />
              </ToolbarLink>
            )}
          </div>
        </div>
        {failure ? (
          <div className="p-3">
            <LoadError error={failure} />
          </div>
        ) : view === "sql" || !table ? (
          <SqlConsole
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
      </div>
    </div>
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
      <div className="min-h-0 flex-1 overflow-auto">
        <DataTable
          bare
          id="editor-structure"
          columns={[
            { id: "name", header: t("common.name"), sortable: true },
            { id: "type", header: t("editor.type"), sortable: true },
            { id: "nullable", header: t("editor.nullable") },
            { id: "default", header: t("editor.default") },
          ]}
          empty={t("editor.noColumns")}
          rows={detail.data.columns.map((column) => ({
            id: column.name,
            sortValues: { name: column.name, type: column.type },
            cells: {
              name: (
                <NameCell
                  icon={column.primary_key ? KeyRoundIcon : ColumnsIcon}
                  extra={
                    column.primary_key && (
                      <Badge variant="secondary">
                        {t("editor.primaryKey")}
                      </Badge>
                    )
                  }
                >
                  <span className="font-mono text-xs">{column.name}</span>
                </NameCell>
              ),
              type: (
                <span className="font-mono text-xs">{column.type ?? "–"}</span>
              ),
              nullable: column.nullable ? t("editor.yes") : t("editor.no"),
              default: column.default ? (
                <span className="font-mono text-xs">{column.default}</span>
              ) : (
                <span className="text-muted-foreground">–</span>
              ),
            },
          }))}
        />
      </div>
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
    const result = rows.data
    const first = (page - 1) * PER_PAGE + 1
    const more = result.row_count === PER_PAGE
    return (
      <>
        <div className="min-h-0 flex-1 overflow-auto">
          <SqlResultTable
            result={result}
            empty={page > 1 ? t("editor.noMoreRows") : t("editor.noRows")}
          />
        </div>
        <div className="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3 py-1 font-mono text-xs text-muted-foreground">
          <span>
            {result.row_count > 0
              ? t("editor.range", {
                  from: first,
                  to: first + result.row_count - 1,
                })
              : t("editor.rows", { count: 0 })}
            {" · "}
            {number.format(result.duration_ms)} ms
          </span>
          <span className="flex items-center">
            {page > 1 && (
              <ToolbarLink
                href={href({ view: undefined, page: page - 1 })}
                label={t("editor.previous")}
              >
                <ChevronLeftIcon />
              </ToolbarLink>
            )}
            {more && (
              <ToolbarLink
                href={href({ view: undefined, page: page + 1 })}
                label={t("editor.next")}
              >
                <ChevronRightIcon />
              </ToolbarLink>
            )}
          </span>
        </div>
      </>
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

function EditorLink({
  href,
  active,
  icon: Icon,
  children,
}: {
  href: string
  active: boolean
  icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm",
        active
          ? "bg-muted font-medium text-foreground"
          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="truncate font-mono text-xs">{children}</span>
    </Link>
  )
}
