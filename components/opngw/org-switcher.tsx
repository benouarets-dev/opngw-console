"use client"

import { Command as CommandPrimitive } from "cmdk"
import {
  ArrowRightIcon,
  ChevronsUpDownIcon,
  LayersIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react"
import * as React from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Kbd } from "@/components/ui/kbd"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

const DOTS = [
  "from-emerald-400 to-teal-600",
  "from-sky-400 to-indigo-600",
  "from-amber-400 to-rose-600",
  "from-fuchsia-400 to-violet-600",
]

/** An organization and the tenants the person can open. */
export interface SwitcherOrganization {
  id: string
  name: string
  tenants: { id: string; name: string; href: string }[]
}

/** The link at the bottom of the list (create a tenant, or all tenants). */
export interface SwitcherFooter {
  label: React.ReactNode
  hint?: React.ReactNode
  href: string
  /** A plus for "create", an arrow for "go to". */
  icon?: "plus" | "arrow"
}

/**
 * Organization and tenant in one switcher: at the top of the sidebar (or, `plain`, in the header of
 * a create page). Shows the organization with the current tenant below it; opens a searchable list
 * of all tenants grouped by organization. `onNavigate` takes the router (e.g. `router.push`); by
 * default the page is loaded. `linkAs` is used for the footer link.
 */
export function OrgSwitcher({
  organizations,
  current,
  plain,
  footer,
  onNavigate,
  linkAs: LinkAs = "a",
  fallbackName = "opngw",
  noTenant = "Account",
  switchLabel = "Switch tenant",
  findPlaceholder = "Find tenant…",
  empty = "Nothing found.",
  singleHint = "Tenants you create or join appear here for quick switching.",
}: {
  organizations: SwitcherOrganization[]
  /** The current tenant's id. */
  current?: string
  /** A button for a page header instead of a sidebar menu entry. */
  plain?: boolean
  footer?: SwitcherFooter
  onNavigate?: (href: string) => void
  linkAs?: React.ElementType
  /** Shown when there is no organization. */
  fallbackName?: string
  /** Second line when no tenant is open (account pages). */
  noTenant?: string
  switchLabel?: string
  findPlaceholder?: string
  empty?: string
  /** Shown under the list when there is at most one tenant. */
  singleHint?: string
}) {
  const [open, setOpen] = React.useState(false)
  const active =
    organizations.find((o) => o.tenants.some((e) => e.id === current)) ??
    organizations[0]
  const tenant = active?.tenants.find((e) => e.id === current)
  const dot = (index: number, size = "size-5") =>
    `${size} shrink-0 rounded-full bg-gradient-to-br ${DOTS[index % DOTS.length]}`
  const tenants = organizations.reduce((n, o) => n + o.tenants.length, 0)
  const go = (href: string) => {
    setOpen(false)
    if (onNavigate) onNavigate(href)
    else window.location.assign(href)
  }
  const label = (
    <>
      <span className={dot(Math.max(0, organizations.indexOf(active)))} />
      <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
        <span className="truncate font-medium">
          {active?.name ?? fallbackName}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {tenant?.name ?? noTenant}
        </span>
      </span>
      <ChevronsUpDownIcon className="ml-auto text-muted-foreground group-data-[collapsible=icon]:hidden" />
    </>
  )
  const popover = (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          plain ? (
            <Button
              variant="ghost"
              aria-label={switchLabel}
              className="h-auto w-60 justify-start gap-2.5 px-2 py-1.5"
            />
          ) : (
            <SidebarMenuButton
              size="lg"
              aria-label={switchLabel}
              className="group-data-[collapsible=icon]:justify-center data-popup-open:bg-sidebar-accent"
            />
          )
        }
      >
        {label}
      </PopoverTrigger>
      <PopoverContent
        className="w-96 max-w-[calc(100vw-2rem)] p-0"
        align="start"
      >
        <Command
          className="rounded-none! p-0"
          filter={(value, search) =>
            value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
          }
        >
          <div className="flex h-12 items-center gap-2.5 border-b px-3.5">
            <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
            <CommandPrimitive.Input
              autoFocus
              placeholder={findPlaceholder}
              className="h-full flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
            />
            <Kbd>Esc</Kbd>
          </div>
          <CommandList className="max-h-80 p-1.5">
            <CommandEmpty>{empty}</CommandEmpty>
            <CommandGroup className="p-0">
              {organizations.flatMap((o, index) =>
                o.tenants.map((e) => (
                  <CommandItem
                    key={e.id}
                    value={`${e.name} ${o.name} ${e.id}`}
                    data-checked={e.id === current}
                    onSelect={() => go(e.href)}
                    className="gap-3 px-2.5 py-2"
                  >
                    <span className={dot(index)} />
                    <span className="truncate">{e.name}</span>
                    {organizations.length > 1 && (
                      <Badge variant="secondary" className="font-normal">
                        {o.name}
                      </Badge>
                    )}
                  </CommandItem>
                ))
              )}
            </CommandGroup>
            {tenants <= 1 && (
              <div className="flex flex-col items-center gap-3 px-6 py-8 text-center">
                <span className="flex size-9 items-center justify-center rounded-lg border">
                  <LayersIcon className="size-4 text-muted-foreground" />
                </span>
                <p className="max-w-60 text-sm text-muted-foreground">
                  {singleHint}
                </p>
              </div>
            )}
          </CommandList>
          {footer && (
            <div className="border-t p-1.5">
              <LinkAs
                href={footer.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-md px-2.5 py-2 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-hidden"
              >
                {footer.icon === "arrow" ? (
                  <ArrowRightIcon className="size-4 text-muted-foreground" />
                ) : (
                  <PlusIcon className="size-4 text-muted-foreground" />
                )}
                <span className="grid">
                  <span className="font-medium">{footer.label}</span>
                  {footer.hint && (
                    <span className="text-xs text-muted-foreground">
                      {footer.hint}
                    </span>
                  )}
                </span>
              </LinkAs>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  )
  if (plain) return popover
  return (
    <SidebarMenu>
      <SidebarMenuItem>{popover}</SidebarMenuItem>
    </SidebarMenu>
  )
}
