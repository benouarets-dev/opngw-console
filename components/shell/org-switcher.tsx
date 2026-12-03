"use client"

import { ArrowRightIcon, ChevronsUpDownIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command"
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
              className="h-auto gap-2.5 px-2 py-1.5"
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
      <PopoverContent className="w-(--anchor-width) min-w-64 p-0" align="start">
        <Command
          filter={(value, search) =>
            value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
          }
        >
          <CommandInput placeholder={t("tenants.search")} autoFocus />
          <CommandList>
            <CommandEmpty>{t("search.empty")}</CommandEmpty>
            <CommandGroup>
              {orgs.flatMap((o, index) =>
                o.tenants.map((e) => (
                  <CommandItem
                    key={e.tenant.id}
                    value={`${e.tenant.name} ${o.organization.name} ${e.tenant.id}`}
                    data-checked={e.tenant.id === current}
                    onSelect={() => go(`/t/${e.tenant.id}`)}
                  >
                    <span className={dot(index, "size-3")} />
                    <span className="truncate">{e.tenant.name}</span>
                    {orgs.length > 1 && (
                      <span className="truncate text-xs text-muted-foreground">
                        {o.organization.name}
                      </span>
                    )}
                  </CommandItem>
                ))
              )}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem
                value="all-tenants"
                onSelect={() => go("/settings/tenants")}
              >
                {t("tenants.all")}
                <CommandShortcut>
                  <ArrowRightIcon className="size-4" />
                </CommandShortcut>
              </CommandItem>
            </CommandGroup>
          </CommandList>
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
