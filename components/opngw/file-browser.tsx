import {
  ChevronRightIcon,
  FileIcon,
  FileImageIcon,
  FileTextIcon,
  FolderIcon,
  FolderOpenIcon,
} from "lucide-react"

import { EmptyState } from "@/components/opngw/empty-state"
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
}

/** The texts of the file browser. */
export interface FileBrowserLabels {
  breadcrumb: string
  name: string
  size: string
  updated: string
  emptyTitle: string
  emptyDescription: string
}

export const FILE_BROWSER_LABELS: FileBrowserLabels = {
  breadcrumb: "Folders",
  name: "Name",
  size: "Size",
  updated: "Updated",
  emptyTitle: "This folder is empty",
  emptyDescription: "Upload files or create a folder.",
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
 * A document library's folder: the breadcrumb and a toolbar on top, then the subfolders and the
 * files with type icon, tags, version, processing state, size and date. Every row is a link; the
 * selected file is highlighted. Phones see name, tags and state; the size and date columns join
 * from `sm` up.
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
}) {
  const labels = { ...FILE_BROWSER_LABELS, ...custom }
  const row =
    "grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/50 @lg/files:grid-cols-[1fr_6rem_9rem]"
  return (
    <div
      data-slot="file-browser"
      className={cn("@container/files flex flex-col gap-3", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FolderBreadcrumb
          path={path}
          label={labels.breadcrumb}
          linkAs={LinkAs}
        />
        {toolbar && <div className="flex items-center gap-2">{toolbar}</div>}
      </div>
      {folders.length + files.length === 0 ? (
        <EmptyState
          icon={FolderOpenIcon}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <div
            className={cn(
              row,
              "border-b bg-muted/30 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/30"
            )}
          >
            <span>{labels.name}</span>
            <span className="text-right @lg/files:text-left">
              {labels.size}
            </span>
            <span className="hidden @lg/files:block">{labels.updated}</span>
          </div>
          <ul className="divide-y">
            {folders.map((folder) => (
              <li key={`folder-${folder.id}`}>
                <LinkAs href={folder.href} className={row}>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <FolderIcon
                      aria-hidden
                      className="size-4 shrink-0 fill-muted text-muted-foreground"
                    />
                    <span className="truncate text-sm font-medium">
                      {folder.name}
                    </span>
                  </span>
                  <span className="text-right text-xs text-muted-foreground @lg/files:text-left">
                    {folder.meta}
                  </span>
                  <span className="hidden @lg/files:block" />
                </LinkAs>
              </li>
            ))}
            {files.map((file) => {
              const Icon = ICON[file.type]
              return (
                <li key={`file-${file.id}`}>
                  <LinkAs
                    href={file.href}
                    aria-current={file.id === selected ? "page" : undefined}
                    className={cn(row, file.id === selected && "bg-muted")}
                  >
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          aria-hidden
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                        <span className="truncate text-sm">{file.name}</span>
                        {file.version && (
                          <span className="shrink-0 font-mono text-xs text-muted-foreground">
                            {file.version}
                          </span>
                        )}
                      </span>
                      {(file.tags?.length || file.status) && (
                        <span className="flex flex-wrap items-center gap-1 pl-6.5">
                          {file.status && (
                            <StatusBadge
                              tone={file.status.tone}
                              pulse={file.status.pulse}
                            >
                              {file.status.label}
                            </StatusBadge>
                          )}
                          {file.tags?.map((tag) => (
                            <Badge
                              key={tag}
                              variant="secondary"
                              className="font-normal"
                            >
                              {tag}
                            </Badge>
                          ))}
                        </span>
                      )}
                    </span>
                    <span className="text-right text-xs text-muted-foreground tabular-nums @lg/files:text-left">
                      {file.size}
                    </span>
                    <span className="hidden text-xs text-muted-foreground tabular-nums @lg/files:block">
                      {file.updated}
                    </span>
                  </LinkAs>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
