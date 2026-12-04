import { ArrowLeftIcon, EyeIcon, TableIcon, TerminalIcon } from "lucide-react"

import { IconLink } from "@/components/opngw/data-browser"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/** A table or view in the explorer's list. */
export interface ExplorerTable {
  name: string
  /** `table`, `view`, `materialized_view`, `foreign_table` or `partitioned_table`. */
  kind: string
  href: string
  active: boolean
}

/** The texts of the explorer. */
export interface DatabaseExplorerLabels {
  back: string
  browser: string
  schemas: string
  tables: string
  noTables: string
  sql: string
}

export const DATABASE_EXPLORER_LABELS: DatabaseExplorerLabels = {
  back: "Back",
  browser: "Schemas and tables",
  schemas: "Schemas",
  tables: "Tables",
  noTables: "No tables yet.",
  sql: "SQL",
}

/**
 * A database as an explorer (Supabase table editor style), the same for SQLite and PostgreSQL:
 * the schemas (when there is more than one), the SQL editor and the tables on the left; the
 * open table's name, kind and Data / Structure tabs, toolbar actions and the view on the right.
 * The URL is the whole state: every entry is a link. It is as high as the screen below a
 * 3.5rem top bar, so only the list and the view scroll; inside a padded layout, cancel the
 * padding with `className` (e.g. `-mx-4 -my-8`).
 */
export function DatabaseExplorer({
  name,
  backHref,
  schemas = [],
  sqlHref,
  sqlActive,
  tables,
  table,
  tabs,
  actions,
  labels: custom,
  linkAs: LinkAs = "a",
  className,
  children,
}: {
  /** The database's name, shown above the list. */
  name: string
  backHref: string
  /** The schemas; listed when there is more than one. */
  schemas?: { name: string; href: string; current: boolean }[]
  sqlHref: string
  /** The SQL editor is open. */
  sqlActive: boolean
  /** The tables of the current schema; `undefined` while they could not be loaded. */
  tables?: ExplorerTable[]
  /** The open table: its name as shown (e.g. `public.orders`) and kind; the SQL title otherwise. */
  table?: { label: string; kind: string; kindLabel?: string }
  /** Data / Structure of the open table. */
  tabs?: { value: string; label: string; href: string; current: boolean }[]
  /** Icon links on the right of the toolbar (`IconLink`). */
  actions?: React.ReactNode
  labels?: Partial<DatabaseExplorerLabels>
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  className?: string
  /** The view: `DataBrowser`, `TableStructure` or `SqlEditor`. */
  children: React.ReactNode
}) {
  const labels = { ...DATABASE_EXPLORER_LABELS, ...custom }
  const entry = (
    active: boolean,
    Icon: React.ComponentType<{ className?: string }>,
    text: string,
    href: string,
    key?: string
  ) => (
    <LinkAs
      key={key}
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
      <span className="truncate font-mono text-xs">{text}</span>
    </LinkAs>
  )
  return (
    <div
      data-slot="database-explorer"
      className={cn(
        "flex h-[calc(100svh-3.5rem)] min-h-0 flex-col md:flex-row",
        className
      )}
    >
      <aside
        aria-label={labels.browser}
        className="flex max-h-[40svh] shrink-0 flex-col overflow-y-auto border-b md:max-h-none md:w-64 md:border-r md:border-b-0"
      >
        <div className="flex h-11 shrink-0 items-center gap-1 border-b pr-3 pl-1.5">
          <IconLink href={backHref} label={labels.back} linkAs={LinkAs}>
            <ArrowLeftIcon />
          </IconLink>
          <span className="truncate text-sm font-medium">{name}</span>
        </div>
        {schemas.length > 1 && (
          <nav
            aria-label={labels.schemas}
            className="flex flex-wrap gap-1 border-b p-3"
          >
            {schemas.map((s) => (
              <LinkAs
                key={s.name}
                href={s.href}
                aria-current={s.current ? "page" : undefined}
                className={cn(
                  "rounded-md border px-2 py-0.5 font-mono text-xs",
                  s.current
                    ? "border-foreground/30 bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {s.name}
              </LinkAs>
            ))}
          </nav>
        )}
        <nav aria-label={labels.tables} className="flex flex-col gap-0.5 p-2">
          {entry(sqlActive, TerminalIcon, labels.sql, sqlHref)}
          <span className="px-2 pt-3 pb-1 text-xs font-medium text-muted-foreground">
            {labels.tables}
            {tables && ` (${tables.length})`}
          </span>
          {tables?.map((t) =>
            entry(
              t.active,
              t.kind.endsWith("view") ? EyeIcon : TableIcon,
              t.name,
              t.href,
              t.name
            )
          )}
          {tables?.length === 0 && (
            <span className="px-2 py-1 text-sm text-muted-foreground">
              {labels.noTables}
            </span>
          )}
        </nav>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex h-11 shrink-0 items-center gap-3 border-b pr-2 pl-3">
          {table ? (
            <>
              <span className="truncate font-mono text-sm font-medium">
                {table.label}
              </span>
              {table.kind !== "table" && (
                <Badge variant="outline">{table.kindLabel ?? table.kind}</Badge>
              )}
              {tabs && (
                <nav className="flex items-center gap-1">
                  {tabs.map((tab) => (
                    <LinkAs
                      key={tab.value}
                      href={tab.href}
                      aria-current={tab.current ? "page" : undefined}
                      className={cn(
                        "rounded-md px-2 py-1 text-sm",
                        tab.current
                          ? "bg-muted font-medium text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tab.label}
                    </LinkAs>
                  ))}
                </nav>
              )}
            </>
          ) : (
            <span className="text-sm font-medium">{labels.sql}</span>
          )}
          {actions && (
            <div className="ml-auto flex items-center">{actions}</div>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}
