import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ColumnsIcon,
  KeyRoundIcon,
} from "lucide-react"

import { DataTable } from "@/components/opngw/data-table"
import { NameCell } from "@/components/opngw/name-cell"
import { type SqlResult, SqlResultTable } from "@/components/opngw/sql-result"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/** A column of a table as the structure shows it. */
export interface TableColumnInfo {
  name: string
  /** The declared type; `null` when it has none (SQLite). */
  type: string | null
  nullable: boolean
  default: string | null
  primary_key: boolean
}

/** The texts of the data browser; `{name}` marks a value. */
export interface DataBrowserLabels {
  /** `{from}` and `{to}`. */
  range: string
  /** `{count}`. */
  rows: string
  previous: string
  next: string
  noRows: string
  noMoreRows: string
  /** `{column}`. */
  sort: string
}

export const DATA_BROWSER_LABELS: DataBrowserLabels = {
  range: "Rows {from}–{to}",
  rows: "{count} rows",
  previous: "Previous page",
  next: "Next page",
  noRows: "No rows.",
  noMoreRows: "No more rows.",
  sort: "Sort by {column}",
}

/** The texts of the table structure. */
export interface TableStructureLabels {
  name: string
  type: string
  nullable: string
  default: string
  primaryKey: string
  noColumns: string
  yes: string
  no: string
}

export const TABLE_STRUCTURE_LABELS: TableStructureLabels = {
  name: "Name",
  type: "Type",
  nullable: "Nullable",
  default: "Default",
  primaryKey: "Primary key",
  noColumns: "No columns.",
  yes: "Yes",
  no: "No",
}

function fill(template: string, values: Record<string, string | number>) {
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
    template
  )
}

/** An icon button that links somewhere, with its label as tooltip (toolbars, the pager). */
export function IconLink({
  href,
  label,
  linkAs: LinkAs = "a",
  children,
}: {
  href: string
  label: string
  /** A framework link (e.g. Next.js `Link`); defaults to `<a>`. */
  linkAs?: React.ElementType
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            nativeButton={false}
            aria-label={label}
            render={<LinkAs href={href} />}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * One page of a table's rows, the same for every engine: the rows with each column's type
 * under its name (a click sorts the page), and a footer with the shown range, the time the
 * query took and links to the previous and next page. Paging is by URL (`pageHref`), so the
 * page itself loads the rows; the next link shows while a page is full.
 */
export function DataBrowser({
  result,
  page,
  perPage,
  pageHref,
  labels: custom,
  locale,
  linkAs,
}: {
  /** The page of rows (with the columns' declared types). */
  result: SqlResult
  /** From 1. */
  page: number
  perPage: number
  /** The URL of another page. */
  pageHref: (page: number) => string
  labels?: Partial<DataBrowserLabels>
  /** Locale of the duration's number format. */
  locale?: string
  linkAs?: React.ElementType
}) {
  const labels = { ...DATA_BROWSER_LABELS, ...custom }
  const number = new Intl.NumberFormat(locale ?? "en-US", {
    maximumFractionDigits: 1,
  })
  const first = (page - 1) * perPage + 1
  const more = result.row_count >= perPage
  return (
    <>
      <div data-slot="data-browser" className="min-h-0 flex-1 overflow-auto">
        <SqlResultTable
          result={result}
          types
          sortLabel={labels.sort}
          empty={page > 1 ? labels.noMoreRows : labels.noRows}
        />
      </div>
      <div className="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3 py-1 font-mono text-xs text-muted-foreground">
        <span>
          {result.row_count > 0
            ? fill(labels.range, {
                from: first,
                to: first + result.row_count - 1,
              })
            : fill(labels.rows, { count: 0 })}
          {" · "}
          {number.format(result.duration_ms)} ms
        </span>
        <span className="flex items-center">
          {page > 1 && (
            <IconLink
              href={pageHref(page - 1)}
              label={labels.previous}
              linkAs={linkAs}
            >
              <ChevronLeftIcon />
            </IconLink>
          )}
          {more && (
            <IconLink
              href={pageHref(page + 1)}
              label={labels.next}
              linkAs={linkAs}
            >
              <ChevronRightIcon />
            </IconLink>
          )}
        </span>
      </div>
    </>
  )
}

/** A table's columns: name (primary key marked), type, nullable and default. */
export function TableStructure({
  columns,
  labels: custom,
  id = "table-structure",
}: {
  columns: TableColumnInfo[]
  labels?: Partial<TableStructureLabels>
  /** Remembers the table's sorting under this id. */
  id?: string
}) {
  const labels = { ...TABLE_STRUCTURE_LABELS, ...custom }
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <DataTable
        bare
        id={id}
        columns={[
          { id: "name", header: labels.name, sortable: true },
          { id: "type", header: labels.type, sortable: true },
          { id: "nullable", header: labels.nullable },
          { id: "default", header: labels.default },
        ]}
        empty={labels.noColumns}
        rows={columns.map((column) => ({
          id: column.name,
          sortValues: { name: column.name, type: column.type },
          cells: {
            name: (
              <NameCell
                icon={column.primary_key ? KeyRoundIcon : ColumnsIcon}
                extra={
                  column.primary_key && (
                    <Badge variant="secondary">{labels.primaryKey}</Badge>
                  )
                }
              >
                <span className="font-mono text-xs">{column.name}</span>
              </NameCell>
            ),
            type: (
              <span className="font-mono text-xs">{column.type ?? "–"}</span>
            ),
            nullable: column.nullable ? labels.yes : labels.no,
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
