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

/** A link of a top-bar menu. */
export interface TopBarLink {
  label: React.ReactNode
  href: string
}

/**
 * The bar above the page: the sidebar toggle and an optional area switcher on the left, the page's
 * name in the middle (with a pulsing dot for live views), the "Create new" menu (only its + below
 * `md`) and further actions (help, the search and shortcuts dialogs) on the right. `linkAs` takes a framework link (e.g. Next.js `Link`).
 */
export function TopBar({
  title,
  live,
  area,
  create = [],
  createLabel = "Create new",
  linkAs: LinkAs = "a",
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
  createLabel?: string
  linkAs?: React.ElementType
  /** Right of the create menu: help buttons, the search and shortcuts dialogs. */
  children?: React.ReactNode
}) {
  return (
    <header
      data-slot="top-bar"
      className="sticky top-0 z-20 grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/60 lg:px-4"
    >
      <div className="flex min-w-0 items-center gap-1">
        <SidebarTrigger />
        {area && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1 font-medium"
                />
              }
            >
              {area.label}
              <ChevronsUpDownIcon className="text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-52">
              {area.links.map((link) => (
                <DropdownMenuItem
                  key={link.href}
                  render={<LinkAs href={link.href} />}
                >
                  {link.label}
                  {area.current === link.href && (
                    <CheckIcon className="ml-auto" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
        <span className="truncate">{title}</span>
        {live && <StatusDot tone="success" pulse />}
      </div>
      <div className="flex items-center justify-end gap-1.5">
        {create.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
              <PlusIcon data-icon="inline-start" />
              <span className="hidden md:inline">{createLabel}</span>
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
        {children}
      </div>
    </header>
  )
}
