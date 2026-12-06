import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  FileIcon,
  FileImageIcon,
  FileTextIcon,
  FolderIcon,
  FolderOpenIcon,
} from "lucide-react"
import * as React from "react"

import { EmptyState } from "@/components/opngw/empty-state"
import { CursorPager, Pager, type PagerLabels } from "@/components/opngw/pager"
import { type RowAction, RowActions } from "@/components/opngw/row-actions"
import { StatusBadge, type Tone } from "@/components/opngw/status-badge"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

/** A folder in the browser's list. */
export interface BrowserFolder {
  id: string
  name: string
  href: string
  /** "4 files". */
  meta?: string
}

/** A file in the browser's list; sizes and dates come formatted. */
export interface BrowserFile {
  id: string
  name: string
  href: string
  /** `image`, `pdf`, `text` or `other`: picks the icon. */
  type: "image" | "pdf" | "text" | "other"
  size: string
  updated: string
  tags?: string[]
  /** Processing state, e.g. `{ tone: "warning", label: "Processing", pulse: true }`. */
  status?: { tone: Tone; label: string; pulse?: boolean }
  /** "v3". */
  version?: string
  /** The MIME type of a bucket object, e.g. `image/webp`; a column of the table view. */
  contentType?: string
}

/** A row of the browser, as `rowActions` receives it. */
export type FileBrowserItem =
  | { kind: "folder"; folder: BrowserFolder }
  | { kind: "file"; file: BrowserFile }

/** The columns the browser can be sorted by. */
export type FileBrowserSortColumn = "name" | "size" | "updated" | "contentType"

/** The current order, from the URL. */
export interface FileBrowserSort {
  column: FileBrowserSortColumn
  direction: "asc" | "desc"
}

/** The texts of the file browser. */
export interface FileBrowserLabels {
  breadcrumb: string
  name: string
  size: string
  updated: string
  emptyTitle: string
  emptyDescription: string
  /** Table view: the content type column. */
  contentType?: string
  /** Header of the row actions column (screen readers). */
  actionsColumn?: string
  /** The row actions button, `{name}`. */
  actions?: string
}

export const FILE_BROWSER_LABELS: FileBrowserLabels = {
  breadcrumb: "Folders",
  name: "Name",
  size: "Size",
  updated: "Updated",
  emptyTitle: "This folder is empty",
  emptyDescription: "Upload files or create a folder.",
  contentType: "Content type",
  actionsColumn: "Actions",
  actions: "Actions for {name}",
}

const ICON = {
  image: FileImageIcon,
  pdf: FileTextIcon,
  text: FileTextIcon,
  other: FileIcon,
} as const

/** The path of the open folder as links, the last one plain. */
export function FolderBreadcrumb({
  path,
  label = FILE_BROWSER_LABELS.breadcrumb,
  linkAs: LinkAs = "a",
}: {
  path: { name: string; href: string }[]
  label?: string
  linkAs?: React.ElementType
}) {
  return (
    <nav aria-label={label} className="flex min-w-0 items-center gap-1 text-sm">
      {path.map((crumb, i) => {
        const last = i === path.length - 1
        return (
          <span
            key={`${i}-${crumb.href}`}
            className="flex min-w-0 items-center gap-1"
          >
            {i > 0 && (
              <ChevronRightIcon
                aria-hidden
                className="size-3.5 shrink-0 text-muted-foreground"
              />
            )}
            {last ? (
              <span aria-current="page" className="truncate font-medium">
                {crumb.name}
              </span>
            ) : (
              <LinkAs
                href={crumb.href}
                className="truncate text-muted-foreground hover:text-foreground"
              >
                {crumb.name}
              </LinkAs>
            )}
          </span>
        )
      })}
    </nav>
  )
}

/**
 * Whether `linkAs` may be handed to a client item (the row menu): always on the client, and on the
 * server only a tag name or a client reference (a function would break the render there).
 */
function crossesToClient(component: React.ElementType) {
  return (
    typeof component === "string" ||
    typeof React.useState === "function" ||
    (component as { $$typeof?: symbol }).$$typeof ===
      Symbol.for("react.client.reference")
  )
}

/** A link that covers its whole row (the row's other cells stay clickable above it). */
const STRETCHED =
  "outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"

function FileMeta({ file }: { file: BrowserFile }) {
  if (!file.tags?.length && !file.status) return null
  return (
    <span className="flex flex-wrap items-center gap-1 pl-6.5">
      {file.status && (
        <StatusBadge tone={file.status.tone} pulse={file.status.pulse}>
          {file.status.label}
        </StatusBadge>
      )}
      {file.tags?.map((tag) => (
        <Badge key={tag} variant="secondary" className="font-normal">
          {tag}
        </Badge>
      ))}
    </span>
  )
}

function Name({
  icon: Icon,
  name,
  version,
  href,
  current,
  linkAs: LinkAs,
  folder,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
  name: string
  version?: string
  href: string
  current?: boolean
  linkAs: React.ElementType
  folder?: boolean
}) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Icon
        aria-hidden
        className={cn(
          "size-4 shrink-0 text-muted-foreground",
          folder && "fill-muted"
        )}
      />
      <LinkAs
        href={href}
        aria-current={current ? "page" : undefined}
        className={cn("truncate text-sm", folder && "font-medium", STRETCHED)}
      >
        {name}
      </LinkAs>
      {version && (
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {version}
        </span>
      )}
    </span>
  )
}

/**
 * A document library's folder or a bucket: the breadcrumb and a toolbar on top, then the
 * subfolders and the files with type icon, tags, version, processing state, size and date. Every
 * row is a link; the selected file is highlighted. Phones see name, tags and state; the size and
 * date columns join from `sm` up.
 *
 * `view="table"` lists bucket objects as a table with size, content type and modified date.
 * Everything else is driven by the server through the URL, so this stays a Server Component.
 * `rowActions(item)` returns the `…` menu of a row as `RowAction`s (download and copy-link
 * entries, rename forms, Server Actions; destructive ones are confirmed), or your own node.
 * Paging takes `page`, `perPage` and `total`, or `cursor`, `nextCursor` and `prevCursor`, with
 * `pageHref(pageOrCursor)` building the links (`undefined` is the first page). Sorting takes
 * `sort` (from the URL) and `sortHref(column, direction)`, which make the headers links.
 * `linkAs` takes a framework link (e.g. Next.js `Link`) for the rows, breadcrumb and pager; the row
 * menus get it too when it is a client reference (a `"use client"` module re-exporting `Link`).
 */
export function FileBrowser({
  path,
  folders,
  files,
  selected,
  toolbar,
  labels: custom,
  linkAs: LinkAs = "a",
  className,
  view = "list",
  rowActions,
  sort,
  sortHref,
  page,
  perPage = 25,
  total,
  cursor,
  nextCursor,
  prevCursor,
  pageHref,
  range,
  pagerLabels,
}: {
  /** From the root to the open folder. */
  path: { name: string; href: string }[]
  folders: BrowserFolder[]
  files: BrowserFile[]
  selected?: string
  /** Right of the breadcrumb: search, upload, new folder. */
  toolbar?: React.ReactNode
  labels?: Partial<FileBrowserLabels>
  linkAs?: React.ElementType
  className?: string
  /** `list` (default) or `table` with size, content type and modified for bucket objects. */
  view?: "list" | "table"
  /** The `…` menu of a row: `RowAction`s, or a node of your own. */
  rowActions?: (item: FileBrowserItem) => RowAction[] | React.ReactNode
  /** The current order (from the URL); shown in the headers. */
  sort?: FileBrowserSort
  /** Makes the column headers links that sort by them. */
  sortHref?: (
    column: FileBrowserSortColumn,
    direction: "asc" | "desc"
  ) => string
  /** Page paging: the current page, starting at 1. */
  page?: number
  /** Page paging: items per page. */
  perPage?: number
  /** Page paging: items over all pages. */
  total?: number
  /** Cursor paging: the current page's cursor (undefined on the first page). */
  cursor?: string
  /** Cursor paging: the next page's cursor; null on the last page. */
  nextCursor?: string | null
  /** Cursor paging: the previous page's cursor; null when it is the first page. */
  prevCursor?: string | null
  /** The URL of a page number or cursor; `undefined` is the first page. */
  pageHref?: (pageOrCursor: number | string | undefined) => string
  /** Cursor paging: text left of the pager, e.g. "Page 2". */
  range?: React.ReactNode
  /** Texts of the pager; see `PAGER_LABELS`. */
  pagerLabels?: Partial<PagerLabels>
}) {
  const labels = {
    ...FILE_BROWSER_LABELS,
    ...custom,
  } as Required<FileBrowserLabels>
  const fill = (name: string) => labels.actions.replace("{name}", name)
  const actions = (item: FileBrowserItem, name: string) => {
    if (!rowActions) return null
    const result = rowActions(item)
    if (Array.isArray(result))
      return (
        <RowActions
          actions={result as RowAction[]}
          label={fill(name)}
          linkAs={crossesToClient(LinkAs) ? LinkAs : undefined}
        />
      )
    return result
  }

  const header = (column: FileBrowserSortColumn, text: string) => {
    if (!sortHref) return text
    const active = sort?.column === column
    const next = active && sort?.direction === "asc" ? "desc" : "asc"
    const Arrow = !active
      ? ArrowUpDownIcon
      : sort?.direction === "asc"
        ? ArrowUpIcon
        : ArrowDownIcon
    return (
      <LinkAs
        href={sortHref(column, next)}
        className={cn(
          "inline-flex items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          active && "text-foreground"
        )}
      >
        {text}
        <Arrow aria-hidden className={cn("size-3", !active && "opacity-50")} />
      </LinkAs>
    )
  }
  const ariaSort = (column: FileBrowserSortColumn) =>
    sort?.column === column
      ? sort.direction === "asc"
        ? ("ascending" as const)
        : ("descending" as const)
      : undefined

  const pager = !pageHref ? null : total !== undefined ? (
    <Pager
      page={page ?? 1}
      total={total}
      size={perPage}
      href={(n) => pageHref(n > 1 ? n : undefined)}
      labels={pagerLabels}
    />
  ) : cursor !== undefined || nextCursor !== undefined ? (
    <CursorPager
      href={(c) => pageHref(c)}
      cursor={cursor}
      trail={prevCursor ? [prevCursor] : cursor ? [""] : []}
      next={nextCursor ?? null}
      range={range}
      labels={pagerLabels}
    />
  ) : null

  const withActions = Boolean(rowActions)
  const row = cn(
    "relative grid items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/50",
    withActions
      ? "grid-cols-[1fr_auto_auto] @lg/files:grid-cols-[1fr_6rem_9rem_auto]"
      : "grid-cols-[1fr_auto] @lg/files:grid-cols-[1fr_6rem_9rem]"
  )
  const empty = folders.length + files.length === 0

  return (
    <div
      data-slot="file-browser"
      data-view={view}
      className={cn("@container/files flex min-w-0 flex-col gap-3", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FolderBreadcrumb
          path={path}
          label={labels.breadcrumb}
          linkAs={LinkAs}
        />
        {toolbar && <div className="flex items-center gap-2">{toolbar}</div>}
      </div>
      {empty ? (
        <EmptyState
          icon={FolderOpenIcon}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
        />
      ) : view === "table" ? (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/30 text-xs text-muted-foreground">
              <tr>
                <th
                  scope="col"
                  aria-sort={ariaSort("name")}
                  className="px-4 py-2 font-medium"
                >
                  {header("name", labels.name)}
                </th>
                <th
                  scope="col"
                  aria-sort={ariaSort("size")}
                  className="px-4 py-2 text-right font-medium"
                >
                  {header("size", labels.size)}
                </th>
                <th
                  scope="col"
                  aria-sort={ariaSort("contentType")}
                  className="hidden px-4 py-2 font-medium @xl/files:table-cell"
                >
                  {header("contentType", labels.contentType)}
                </th>
                <th
                  scope="col"
                  aria-sort={ariaSort("updated")}
                  className="hidden px-4 py-2 font-medium @lg/files:table-cell"
                >
                  {header("updated", labels.updated)}
                </th>
                {withActions && (
                  <th scope="col" className="w-0 px-2 py-2">
                    <span className="sr-only">{labels.actionsColumn}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y">
              {folders.map((folder) => (
                <tr
                  key={`folder-${folder.id}`}
                  className="relative transition-colors hover:bg-muted/50"
                >
                  <td className="w-full max-w-0 px-4 py-2.5">
                    <Name
                      icon={FolderIcon}
                      name={folder.name}
                      href={folder.href}
                      linkAs={LinkAs}
                      folder
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs whitespace-nowrap text-muted-foreground">
                    {folder.meta}
                  </td>
                  <td className="hidden px-4 py-2.5 @xl/files:table-cell" />
                  <td className="hidden px-4 py-2.5 @lg/files:table-cell" />
                  {withActions && (
                    <td className="relative z-10 px-2 py-1.5 text-right">
                      {actions({ kind: "folder", folder }, folder.name)}
                    </td>
                  )}
                </tr>
              ))}
              {files.map((file) => (
                <tr
                  key={`file-${file.id}`}
                  className={cn(
                    "relative transition-colors hover:bg-muted/50",
                    file.id === selected && "bg-muted"
                  )}
                >
                  <td className="w-full max-w-0 px-4 py-2.5">
                    <span className="flex min-w-0 flex-col gap-1">
                      <Name
                        icon={ICON[file.type]}
                        name={file.name}
                        version={file.version}
                        href={file.href}
                        current={file.id === selected}
                        linkAs={LinkAs}
                      />
                      <FileMeta file={file} />
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                    {file.size}
                  </td>
                  <td className="hidden px-4 py-2.5 font-mono text-xs whitespace-nowrap text-muted-foreground @xl/files:table-cell">
                    {file.contentType}
                  </td>
                  <td className="hidden px-4 py-2.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums @lg/files:table-cell">
                    {file.updated}
                  </td>
                  {withActions && (
                    <td className="relative z-10 px-2 py-1.5 text-right">
                      {actions({ kind: "file", file }, file.name)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <div
            className={cn(
              row,
              "border-b bg-muted/30 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/30"
            )}
          >
            <span>{header("name", labels.name)}</span>
            <span className="text-right @lg/files:text-left">
              {header("size", labels.size)}
            </span>
            <span className="hidden @lg/files:block">
              {header("updated", labels.updated)}
            </span>
            {withActions && (
              <span className="w-7">
                <span className="sr-only">{labels.actionsColumn}</span>
              </span>
            )}
          </div>
          <ul className="divide-y">
            {folders.map((folder) => (
              <li key={`folder-${folder.id}`} className={row}>
                <Name
                  icon={FolderIcon}
                  name={folder.name}
                  href={folder.href}
                  linkAs={LinkAs}
                  folder
                />
                <span className="text-right text-xs text-muted-foreground @lg/files:text-left">
                  {folder.meta}
                </span>
                <span className="hidden @lg/files:block" />
                {withActions && (
                  <span className="relative z-10 -my-1 flex w-7 justify-end">
                    {actions({ kind: "folder", folder }, folder.name)}
                  </span>
                )}
              </li>
            ))}
            {files.map((file) => (
              <li
                key={`file-${file.id}`}
                className={cn(row, file.id === selected && "bg-muted")}
              >
                <span className="flex min-w-0 flex-col gap-1">
                  <Name
                    icon={ICON[file.type]}
                    name={file.name}
                    version={file.version}
                    href={file.href}
                    current={file.id === selected}
                    linkAs={LinkAs}
                  />
                  <FileMeta file={file} />
                </span>
                <span className="text-right text-xs text-muted-foreground tabular-nums @lg/files:text-left">
                  {file.size}
                </span>
                <span className="hidden text-xs text-muted-foreground tabular-nums @lg/files:block">
                  {file.updated}
                </span>
                {withActions && (
                  <span className="relative z-10 -my-1 flex w-7 justify-end">
                    {actions({ kind: "file", file }, file.name)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {pager}
    </div>
  )
}
