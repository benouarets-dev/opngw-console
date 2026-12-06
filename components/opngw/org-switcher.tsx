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
import { cn } from "@/lib/utils"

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

export interface OrgSwitcherLabels {
  /** Shown when there is no organization. */
  fallbackName: string
  /** Second line when no tenant is open (account pages). */
  noTenant: string
  /** Accessible name of the trigger. */
  switch: string
  /** Placeholder and name of the filter. */
  find: string
  empty: string
  /** Shown under the list when there is at most one tenant. */
  singleHint: string
  /** Read after the current tenant. */
  current: string
  /** The key cap that closes the list. */
  close: string
}

export const ORG_SWITCHER_LABELS: OrgSwitcherLabels = {
  fallbackName: "opngw",
  noTenant: "Account",
  switch: "Switch tenant",
  find: "Find tenant…",
  empty: "Nothing found.",
  singleHint: "Tenants you create or join appear here for quick switching.",
  current: "(current)",
  close: "Esc",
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
  fallbackName,
  noTenant,
  switchLabel,
  findPlaceholder,
  empty,
  singleHint,
  labels: custom,
  className,
}: {
  /** The organizations with their tenants. */
  organizations: SwitcherOrganization[]
  /** The current tenant's id. */
  current?: string
  /** A button for a page header instead of a sidebar menu entry. */
  plain?: boolean
  /** A link at the bottom of the list. */
  footer?: SwitcherFooter
  /** Navigates to a chosen tenant; defaults to `location.assign`. */
  onNavigate?: (href: string) => void
  /** The link component for the footer, e.g. Next.js `Link`. */
  linkAs?: React.ElementType
  /** @deprecated Use `labels.fallbackName`. */
  fallbackName?: string
  /** @deprecated Use `labels.noTenant`. */
  noTenant?: string
  /** @deprecated Use `labels.switch`. */
  switchLabel?: string
  /** @deprecated Use `labels.find`. */
  findPlaceholder?: string
  /** @deprecated Use `labels.empty`. */
  empty?: string
  /** @deprecated Use `labels.singleHint`. */
  singleHint?: string
  /** Texts; see `ORG_SWITCHER_LABELS`. */
  labels?: Partial<OrgSwitcherLabels>
  /** Classes of the trigger. */
  className?: string
}) {
  const labels: OrgSwitcherLabels = {
    ...ORG_SWITCHER_LABELS,
    ...Object.fromEntries(
      Object.entries({
        fallbackName,
        noTenant,
        switch: switchLabel,
        find: findPlaceholder,
        empty,
        singleHint,
      }).filter(([, v]) => v !== undefined)
    ),
    ...custom,
  }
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
      <span
        aria-hidden
        className={dot(Math.max(0, organizations.indexOf(active)))}
      />
      <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
        <span className="truncate font-medium">
          {active?.name ?? labels.fallbackName}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {tenant?.name ?? labels.noTenant}
        </span>
      </span>
      <ChevronsUpDownIcon
        aria-hidden
        className="ml-auto text-muted-foreground group-data-[collapsible=icon]:hidden"
      />
    </>
  )
  const popover = (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          plain ? (
            <Button
              variant="ghost"
              aria-label={labels.switch}
              className={cn(
                "h-auto w-60 max-w-full justify-start gap-2.5 px-2 py-1.5",
                className
              )}
            />
          ) : (
            <SidebarMenuButton
              size="lg"
              aria-label={labels.switch}
              className={cn(
                "group-data-[collapsible=icon]:justify-center data-popup-open:bg-sidebar-accent",
                className
              )}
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
            <SearchIcon
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
            <CommandPrimitive.Input
              autoFocus
              aria-label={labels.find}
              placeholder={labels.find}
              className="h-full flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
            />
            <Kbd aria-hidden>{labels.close}</Kbd>
          </div>
          <CommandList className="max-h-80 p-1.5">
            <CommandEmpty>{labels.empty}</CommandEmpty>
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
                    <span aria-hidden className={dot(index)} />
                    <span className="truncate">
                      {e.name}
                      {e.id === current && (
                        <span className="sr-only"> {labels.current}</span>
                      )}
                    </span>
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
                  <LayersIcon
                    aria-hidden
                    className="size-4 text-muted-foreground"
                  />
                </span>
                <p className="max-w-60 text-sm text-muted-foreground">
                  {labels.singleHint}
                </p>
              </div>
            )}
          </CommandList>
          {footer && (
            <div className="border-t p-1.5">
              <LinkAs
                href={footer.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-md px-2.5 py-2 text-sm outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {footer.icon === "arrow" ? (
                  <ArrowRightIcon
                    aria-hidden
                    className="size-4 text-muted-foreground"
                  />
                ) : (
                  <PlusIcon
                    aria-hidden
                    className="size-4 text-muted-foreground"
                  />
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
