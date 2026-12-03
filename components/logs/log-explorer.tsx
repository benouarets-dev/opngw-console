import { RefreshCwIcon, SearchIcon } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { getT } from "@/lib/i18n/server"

/**
 * A log page as an explorer (Supabase Logs style): the filter panel on the left, the toolbar,
 * the histogram and the table on the right. It fills the content area edge to edge below the top
 * bar (cancelling the console layout's padding), so only the panel and the table scroll.
 */
export async function LogExplorer({
  panel,
  toolbar,
  histogram,
  children,
  footer,
}: {
  /** The filter panel: time range, facets, text filters. */
  panel: React.ReactNode
  /** Search on the left, icon buttons on the right (`LogSearch`, `ToolbarLink`). */
  toolbar: React.ReactNode
  histogram?: React.ReactNode
  /** The table (`LogTable`). */
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  const t = await getT()
  return (
    <div className="-mx-4 -my-8 flex h-[calc(100svh-3.5rem)] min-h-0 flex-col md:flex-row lg:-mx-8 lg:-my-10">
      <aside
        aria-label={t("logs.filters")}
        className="flex max-h-[40svh] shrink-0 flex-col overflow-y-auto border-b md:max-h-none md:w-64 md:border-r md:border-b-0"
      >
        {panel}
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex h-11 shrink-0 items-center gap-1 border-b pr-2 pl-3">
          {toolbar}
        </div>
        {histogram && (
          <div className="h-28 shrink-0 border-b px-4 pt-3 pb-1">
            {histogram}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-auto">{children}</div>
        {footer && (
          <div className="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 font-mono text-xs text-muted-foreground">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * The search of the toolbar: a plain GET form on one parameter; hidden fields keep the others.
 */
export function LogSearch({
  name,
  value,
  placeholder,
  keep,
}: {
  name: string
  value?: string
  placeholder: string
  keep: URLSearchParams
}) {
  return (
    <form
      action=""
      role="search"
      key={value ?? ""}
      className="flex min-w-0 flex-1 items-center gap-2"
    >
      {[...keep.entries()]
        .filter(([k]) => k !== name)
        .map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
      <SearchIcon
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
      />
      <Input
        type="search"
        name={name}
        defaultValue={value ?? ""}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-8 border-0 bg-transparent px-0 font-mono text-xs shadow-none focus-visible:ring-0 dark:bg-transparent"
      />
    </form>
  )
}

/** An icon button of the toolbar that links somewhere, with its label as tooltip. */
export function ToolbarLink({
  href,
  label,
  children,
}: {
  href: string
  label: string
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
            render={<Link href={href} prefetch={false} />}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** Reloads the same view (the URL is the whole state). */
export async function RefreshLink({ href }: { href: string }) {
  const t = await getT()
  return (
    <ToolbarLink href={href} label={t("logs.refresh")}>
      <RefreshCwIcon />
    </ToolbarLink>
  )
}
