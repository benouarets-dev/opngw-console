"use client"

import { ArrowRightIcon, CheckIcon, ChevronsUpDownIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import * as React from "react"

import { Mark } from "@/components/brand"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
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

/** Tenant and organization at the top of the sidebar; a searchable list of all tenants. */
export function TeamSwitcher({ me, current }: { me: Me; current?: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const go = (href: string) => {
    setOpen(false)
    router.push(href)
  }
  const all = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, tenant: e.tenant }))
  )
  const active = all.find((e) => e.tenant.id === current) ?? all[0]
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={
              <SidebarMenuButton
                size="lg"
                aria-label={t("nav.switchTenant")}
                className="data-popup-open:bg-sidebar-accent"
              />
            }
          >
            <div className="flex aspect-square size-8 items-center justify-center rounded-lg border bg-background">
              <Mark />
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">
                {active?.tenant.name ?? "opngw"}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {active?.org.name}
              </span>
            </div>
            <ChevronsUpDownIcon className="ml-auto" />
          </PopoverTrigger>
          <PopoverContent className="w-72 p-0" align="start">
            <Command
              filter={(value, search) =>
                value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
              }
            >
              <CommandInput placeholder={t("tenants.search")} autoFocus />
              <CommandList>
                <CommandEmpty>{t("search.empty")}</CommandEmpty>
                {me.organizations.map((o) => (
                  <CommandGroup
                    key={o.organization.id}
                    heading={
                      me.organizations.length > 1
                        ? o.organization.name
                        : undefined
                    }
                  >
                    {o.tenants.map((e) => (
                      <CommandItem
                        key={e.tenant.id}
                        value={`${e.tenant.name} ${o.organization.name} ${e.tenant.id}`}
                        onSelect={() => go(`/t/${e.tenant.id}`)}
                        aria-current={
                          e.tenant.id === active?.tenant.id ? "page" : undefined
                        }
                      >
                        <span className="truncate">{e.tenant.name}</span>
                        {e.tenant.id === active?.tenant.id && (
                          <CheckIcon className="ml-auto" />
                        )}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    value="all-tenants"
                    onSelect={() => go("/settings/tenants")}
                  >
                    {t("tenants.all")}
                    <ArrowRightIcon className="ml-auto" />
                  </CommandItem>
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
