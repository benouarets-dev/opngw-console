"use client"

import { Command as CommandPrimitive } from "cmdk"
import {
  ArrowRightIcon,
  ChevronsUpDownIcon,
  LayersIcon,
  PlusIcon,
  SearchIcon,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import * as React from "react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
import { useI18n } from "@/lib/i18n/client"
import type { Me } from "@/lib/types"

const DOTS = [
  "from-emerald-400 to-teal-600",
  "from-sky-400 to-indigo-600",
  "from-amber-400 to-rose-600",
  "from-fuchsia-400 to-violet-600",
]

/**
 * Organization and tenant in one switcher: at the top of the sidebar (or, `plain`, in the header of
 * a create page). Shows the organization with the current tenant below it; opens a searchable list
 * of all tenants grouped by organization.
 */
export function OrgSwitcher({
  me,
  current,
  plain,
}: {
  me: Me
  current?: string
  plain?: boolean
}) {
  const { t } = useI18n()
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const orgs = me.organizations
  const active =
    orgs.find((o) => o.tenants.some((e) => e.tenant.id === current)) ?? orgs[0]
  const tenant = active?.tenants.find((e) => e.tenant.id === current)
  const dot = (index: number, size = "size-5") =>
    `${size} shrink-0 rounded-full bg-gradient-to-br ${DOTS[index % DOTS.length]}`
  const tenants = orgs.reduce((n, o) => n + o.tenants.length, 0)
  const admin = orgs.some((o) => o.role === "owner" || o.role === "admin")
  const go = (href: string) => {
    setOpen(false)
    router.push(href)
  }
  const label = (
    <>
      <span className={dot(Math.max(0, orgs.indexOf(active)))} />
      <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
        <span className="truncate font-medium">
          {active?.organization.name ?? "opngw"}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {tenant?.tenant.name ?? t("nav.account")}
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
              aria-label={t("nav.switchTenant")}
              className="h-auto w-60 justify-start gap-2.5 px-2 py-1.5"
            />
          ) : (
            <SidebarMenuButton
              size="lg"
              aria-label={t("nav.switchTenant")}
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
              placeholder={t("tenants.find")}
              className="h-full flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
            />
            <Kbd>Esc</Kbd>
          </div>
          <CommandList className="max-h-80 p-1.5">
            <CommandEmpty>{t("search.empty")}</CommandEmpty>
            <CommandGroup className="p-0">
              {orgs.flatMap((o, index) =>
                o.tenants.map((e) => (
                  <CommandItem
                    key={e.tenant.id}
                    value={`${e.tenant.name} ${o.organization.name} ${e.tenant.id}`}
                    data-checked={e.tenant.id === current}
                    onSelect={() => go(`/t/${e.tenant.id}`)}
                    className="gap-3 px-2.5 py-2"
                  >
                    <span className={dot(index)} />
                    <span className="truncate">{e.tenant.name}</span>
                    {orgs.length > 1 && (
                      <Badge variant="secondary" className="font-normal">
                        {o.organization.name}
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
                  {t("tenants.switchHint")}
                </p>
              </div>
            )}
          </CommandList>
          <div className="border-t p-1.5">
            <Link
              href={admin ? "/settings/tenants/new" : "/settings/tenants"}
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-md px-2.5 py-2 text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-hidden"
            >
              {admin ? (
                <PlusIcon className="size-4 text-muted-foreground" />
              ) : (
                <ArrowRightIcon className="size-4 text-muted-foreground" />
              )}
              <span className="grid">
                <span className="font-medium">
                  {admin ? t("settings.newTenant") : t("tenants.all")}
                </span>
                {admin && (
                  <span className="text-xs text-muted-foreground">
                    {t("tenants.newHint")}
                  </span>
                )}
              </span>
            </Link>
          </div>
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
