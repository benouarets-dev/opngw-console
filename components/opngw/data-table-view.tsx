"use client"

import {
  type ColumnDef,
  type ColumnVisibilityState,
  columnVisibilityFeature,
  createSortedRowModel,
  rowSortingFeature,
  type SortFn,
  type SortingState,
  tableFeatures,
  type Updater,
  useTable,
} from "@tanstack/react-table"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  Columns3Icon,
} from "lucide-react"
import * as React from "react"

import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

/** A value to sort a cell by. */
export type SortValue = string | number | null | undefined

/** Ascending order of two sort values: numbers by value, text naturally; empty values last. */
export function compareSortValues(a: SortValue, b: SortValue): number {
  const emptyA = a === null || a === undefined || a === ""
  const emptyB = b === null || b === undefined || b === ""
  if (emptyA || emptyB) return emptyA === emptyB ? 0 : emptyA ? 1 : -1
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: "base",
  })
}

/**
 * A column of a DataTable. Serializable, so Server Components can pass it to the client table:
 * the cells are pre-rendered per row and sorting on the server is a link.
 */
export interface DataTableColumn {
  id: string
  /** The header text; "" for a narrow column of row actions. */
  header: string
  /** Right-aligned numbers, or a narrow column for row actions. */
  align?: "right"
  className?: string
  /**
   * Sorting in the browser by the rows' `sortValues` (or a plain text/number cell). Without
   * `sortHref` this sorts only the rows that are loaded, i.e. the current page of a paged list.
   */
  sortable?: boolean
  /** Sorting on the server: the URL that sorts the list by this column (`?sort=`). */
  sortHref?: string
  /** The column the list is sorted by now (server sorting). */
  sorted?: "asc" | "desc"
  /** Can be hidden in the Columns menu; defaults to true for a column with a header. */
  hideable?: boolean
}

export interface DataTableRow {
  id: string
  /** The cells by column id. */
  cells: Record<string, React.ReactNode>
  /** Values to sort by, by column id, when a cell is not plain text. */
  sortValues?: Record<string, SortValue>
}

const features = tableFeatures({
  rowSortingFeature,
  columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(),
})

type Features = typeof features

const sortFn: SortFn<Features, DataTableRow> = (a, b, id) =>
  compareSortValues(a.getValue<SortValue>(id), b.getValue<SortValue>(id))

function sortValueOf(row: DataTableRow, id: string): SortValue {
  if (row.sortValues && id in row.sortValues) return row.sortValues[id]
  const cell = row.cells[id]
  return typeof cell === "string" || typeof cell === "number" ? cell : undefined
}

// Hidden columns per table in localStorage (a convenience of this browser), read with
// useSyncExternalStore so the server render and hydration show every column.
const listeners = new Set<() => void>()
const memory = new Map<string, string>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", listener)
  }
}

function readHidden(key: string) {
  try {
    return window.localStorage.getItem(key) ?? memory.get(key) ?? ""
  } catch {
    return memory.get(key) ?? ""
  }
}

function writeHidden(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    memory.set(key, value)
  }
  for (const listener of listeners) listener()
}

function useHiddenColumns(key: string) {
  const raw = React.useSyncExternalStore(
    subscribe,
    () => readHidden(key),
    () => ""
  )
  const visibility = React.useMemo<ColumnVisibilityState>(() => {
    try {
      const hidden: unknown = raw ? JSON.parse(raw) : []
      return Array.isArray(hidden)
        ? Object.fromEntries(hidden.map((id) => [String(id), false]))
        : {}
    } catch {
      return {}
    }
  }, [raw])
  const setVisibility = React.useCallback(
    (updater: Updater<ColumnVisibilityState>) => {
      const next = typeof updater === "function" ? updater(visibility) : updater
      const hidden = Object.keys(next).filter((id) => next[id] === false)
      writeHidden(key, JSON.stringify(hidden))
    },
    [key, visibility]
  )
  return [visibility, setVisibility] as const
}

// Opaque backgrounds for the sticky first column (the row and header tints are translucent).
const stickyHead =
  "sticky left-0 z-1 bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]"
const stickyCell =
  "sticky left-0 z-1 bg-card in-[tr:hover]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]"

/** The client part of DataTable: TanStack Table with sorting and column visibility. */
export function DataTableView({
  id,
  columns,
  rows,
  toolbar,
  columnsMenu,
  emptyState,
  footer,
  bare,
  className,
  columnsLabel = "Columns",
  showColumnsLabel = "Show columns",
  storageKey = "opngw.table",
  linkAs: LinkAs = "a",
  stickyFirstColumn = true,
}: {
  /** The control's id, so `<Label htmlFor>` names it. */
  id?: string
  /** The columns in order: id, header, sorting and alignment. */
  columns: DataTableColumn[]
  /** The rows: an id and pre-rendered cells by column id. */
  rows: DataTableRow[]
  /** Above the table; the Columns menu follows it. */
  toolbar?: React.ReactNode
  /** The Columns menu; by default shown with a toolbar or with more than three columns. */
  columnsMenu?: boolean
  /** Rendered instead of the table when there are no rows. */
  emptyState: React.ReactNode
  /** Under the card, e.g. the pager. */
  footer?: React.ReactNode
  /** Only the table, without the card around it. */
  bare?: boolean
  /** Classes of the outer element. */
  className?: string
  /** The text and name of the Columns menu. */
  columnsLabel?: string
  /** Shows the Columns menu's text next to its icon. */
  showColumnsLabel?: string
  /** Prefix of the localStorage key of the hidden columns. */
  storageKey?: string
  /** Link for server sorting (`sortHref`), e.g. Next.js `Link`; defaults to `<a>`. */
  linkAs?: React.ElementType
  /** Keeps the first column in view while a table wider than its card scrolls sideways. */
  stickyFirstColumn?: boolean
}) {
  const meta = React.useMemo(
    () => new Map(columns.map((c) => [c.id, c])),
    [columns]
  )
  const defs = React.useMemo<ColumnDef<Features, DataTableRow>[]>(
    () =>
      columns.map((c) => ({
        id: c.id,
        accessorFn: (row: DataTableRow) => sortValueOf(row, c.id),
        enableSorting: !!c.sortable && !c.sortHref,
        enableHiding: c.hideable ?? c.header !== "",
        sortFn,
        sortUndefined: "last" as const,
      })),
    [columns]
  )
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [visibility, setVisibility] = useHiddenColumns(
    `${storageKey}.${id ?? columns.map((c) => c.id).join(",")}`
  )
  const table = useTable({
    features,
    columns: defs,
    data: rows,
    getRowId: (row) => row.id,
    state: { sorting, columnVisibility: visibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setVisibility,
  })

  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide())
  const showMenu =
    !bare &&
    (columnsMenu ?? ((!!toolbar && hideable.length > 1) || hideable.length > 3))

  const header = (
    column: ReturnType<typeof table.getAllLeafColumns>[number]
  ) => {
    const c = meta.get(column.id)
    if (!c) return null
    const sorted = c.sortHref ? (c.sorted ?? false) : column.getIsSorted()
    if (!c.sortHref && !column.getCanSort()) return c.header
    const Icon =
      sorted === "asc"
        ? ArrowUpIcon
        : sorted === "desc"
          ? ArrowDownIcon
          : ArrowUpDownIcon
    const content = (
      <>
        {c.header}
        <Icon className={cn(!sorted && "opacity-50")} />
      </>
    )
    const classes = cn(
      buttonVariants({ variant: "ghost", size: "sm" }),
      "h-7 font-medium text-muted-foreground hover:text-foreground",
      c.align === "right" ? "-mr-2.5" : "-ml-2.5",
      sorted && "text-foreground"
    )
    return c.sortHref ? (
      <LinkAs href={c.sortHref} className={classes}>
        {content}
      </LinkAs>
    ) : (
      <button
        type="button"
        className={classes}
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        {content}
      </button>
    )
  }

  const ariaSort = (id: string) => {
    const c = meta.get(id)
    const sorted = c?.sortHref
      ? c.sorted
      : table.getColumn(id)?.getIsSorted() || undefined
    return sorted === "asc"
      ? "ascending"
      : sorted === "desc"
        ? "descending"
        : undefined
  }

  const visible = table.getVisibleLeafColumns()
  // The first column (usually the name) stays put while a wide table scrolls sideways on phones.
  const sticky = stickyFirstColumn && visible.length > 2
  const grid = (
    <Table>
      <TableHeader className="bg-muted/50">
        <TableRow className="hover:bg-transparent">
          {visible.map((column, index) => {
            const c = meta.get(column.id)
            return (
              <TableHead
                key={column.id}
                aria-sort={ariaSort(column.id)}
                className={cn(
                  "h-10 px-4 text-muted-foreground",
                  c?.align === "right" && "text-right",
                  sticky && index === 0 && stickyHead,
                  c?.className
                )}
              >
                {header(column)}
              </TableHead>
            )
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id}>
            {row.getVisibleCells().map((cell, index) => (
              <TableCell
                key={cell.id}
                className={cn(
                  "h-12 px-4",
                  sticky && index === 0 && stickyCell,
                  meta.get(cell.column.id)?.align === "right" &&
                    "text-right tabular-nums"
                )}
              >
                {row.original.cells[cell.column.id] ?? null}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )

  const menu = showMenu && hideable.length > 0 && (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            className="h-9 shrink-0"
            aria-label={columnsLabel}
          />
        }
      >
        <Columns3Icon data-icon="inline-start" />
        <span className="hidden sm:inline">{columnsLabel}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{showColumnsLabel}</DropdownMenuLabel>
          {hideable.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={column.getIsVisible()}
              onCheckedChange={(value) => column.toggleVisibility(!!value)}
            >
              {meta.get(column.id)?.header}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  if (bare) {
    return (
      <div className={className}>
        {rows.length === 0 ? emptyState : grid}
        {footer && <div className="border-t px-4 py-3">{footer}</div>}
      </div>
    )
  }
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {(toolbar || menu) && (
        <div className="flex items-center gap-2">
          {toolbar}
          {menu && <div className={cn(!toolbar && "ml-auto")}>{menu}</div>}
        </div>
      )}
      {rows.length === 0 ? (
        emptyState
      ) : (
        <Card className="gap-0 overflow-hidden py-0">{grid}</Card>
      )}
      {footer}
    </div>
  )
}
