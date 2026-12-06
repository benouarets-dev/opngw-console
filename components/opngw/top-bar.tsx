"use client"

import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react"

import { StatusDot } from "@/components/opngw/status-badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

/** A link of a top-bar menu. */
export interface TopBarLink {
  label: React.ReactNode
  href: string
}

export interface TopBarLabels {
  /** The "Create new" menu (only its + shows below `md`). */
  create: string
  /** Accessible name of the sidebar toggle. */
  toggleSidebar: string
  /** Names the pulsing dot of a live view. */
  live: string
}

export const TOP_BAR_LABELS: TopBarLabels = {
  create: "Create new",
  toggleSidebar: "Toggle sidebar",
  live: "Live",
}

/**
 * The bar above the page: the sidebar toggle and an optional area switcher on the left, the page's
 * name in the middle (with a pulsing dot for live views), the "Create new" menu (only its + below
 * `md`) and further actions (help, the search and shortcuts dialogs) on the right. The title
 * truncates instead of pushing the sides out at narrow widths. `linkAs` takes a framework link
 * (e.g. Next.js `Link`). Render it inside a `SidebarProvider` (the `ConsoleShell` does).
 */
export function TopBar({
  title,
  live,
  area,
  create = [],
  createLabel,
  linkAs: LinkAs = "a",
  actions,
  sidebarTrigger = true,
  labels: custom,
  className,
  children,
}: {
  /** The current page's name. */
  title?: React.ReactNode
  /** A streaming view: a pulsing dot next to the title. */
  live?: boolean
  /** Pages of an area to switch between (e.g. the account pages), as a menu on the left. */
  area?: { label: React.ReactNode; links: TopBarLink[]; current?: string }
  /** Entries of the "Create new" menu; without any there is no menu. */
  create?: TopBarLink[]
  /** @deprecated Use `labels.create`. */
  createLabel?: string
  /** The link component, e.g. Next.js `Link`. */
  linkAs?: React.ElementType
  /** Right of the create menu; same as `children`. */
  actions?: React.ReactNode
  /** Show the sidebar toggle (needs a `SidebarProvider`). */
  sidebarTrigger?: boolean
  /** Texts; see `TOP_BAR_LABELS`. */
  labels?: Partial<TopBarLabels>
  className?: string
  /** Right of the create menu: help buttons, the search and shortcuts dialogs. */
  children?: React.ReactNode
}) {
  const labels = {
    ...TOP_BAR_LABELS,
    ...(createLabel ? { create: createLabel } : null),
    ...custom,
  }
  return (
    <header
      data-slot="top-bar"
      className={cn(
        "sticky top-0 z-20 grid h-14 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/60 md:grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] lg:px-4",
        className
      )}
    >
      <div className="flex min-w-0 items-center gap-1">
        {sidebarTrigger && <SidebarTrigger aria-label={labels.toggleSidebar} />}
        {area && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  className="min-w-0 gap-1 font-medium max-md:max-w-32"
                />
              }
            >
              <span className="truncate">{area.label}</span>
              <ChevronsUpDownIcon className="text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-52">
              {area.links.map((link) => (
                <DropdownMenuItem
                  key={link.href}
                  render={
                    <LinkAs
                      href={link.href}
                      aria-current={
                        area.current === link.href ? "page" : undefined
                      }
                    />
                  }
                >
                  {link.label}
                  {area.current === link.href && (
                    <CheckIcon aria-hidden className="ml-auto" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {/* Phones: the title takes the room the buttons leave and truncates; centred from md. */}
      <div className="flex min-w-0 items-center gap-2 text-sm font-medium max-md:justify-center">
        <span className="truncate">{title}</span>
        {live && <StatusDot tone="success" pulse label={labels.live} />}
      </div>
      <div className="flex min-w-0 items-center justify-end gap-1.5">
        {create.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={labels.create}
                  className="max-md:size-8 max-md:px-0"
                />
              }
            >
              <PlusIcon data-icon="inline-start" />
              <span className="hidden md:inline">{labels.create}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              {create.map((link) => (
                <DropdownMenuItem
                  key={link.href}
                  render={<LinkAs href={link.href} />}
                >
                  {link.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {actions ?? children}
      </div>
    </header>
  )
}
