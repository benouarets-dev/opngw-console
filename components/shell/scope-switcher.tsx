"use client"

import { ArrowRightIcon, CheckIcon, ChevronsUpDownIcon } from "lucide-react"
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
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useI18n } from "@/lib/i18n/client"
import type { Me } from "@/lib/types"

/** "Organization / Tenant ▾" in the top bar: a searchable list of all tenants. */
export function ScopeSwitcher({ me, current }: { me: Me; current?: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const all = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, tenant: e.tenant }))
  )
  const active = current ? all.find((e) => e.tenant.id === current) : undefined
  const go = (href: string) => {
    setOpen(false)
    router.push(href)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={t("nav.switchTenant")}
            className="gap-1.5 px-2 font-medium"
          />
        }
      >
        {active ? (
          <>
            <span className="hidden text-muted-foreground sm:inline">
              {active.org.name}
            </span>
            <span className="hidden text-muted-foreground/50 sm:inline">/</span>
            <span className="max-w-48 truncate">{active.tenant.name}</span>
          </>
        ) : (
          <span>{t("nav.account")}</span>
        )}
        <ChevronsUpDownIcon className="text-muted-foreground" />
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
                heading={o.organization.name}
              >
                {o.tenants.map((e) => (
                  <CommandItem
                    key={e.tenant.id}
                    value={`${e.tenant.name} ${o.organization.name} ${e.tenant.id}`}
                    onSelect={() => go(`/t/${e.tenant.id}`)}
                  >
                    <span className="truncate">{e.tenant.name}</span>
                    {e.tenant.id === current && (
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
  )
}
