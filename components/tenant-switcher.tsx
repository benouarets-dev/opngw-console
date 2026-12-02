"use client"

import {
  ArrowRightIcon,
  CheckIcon,
  ChevronsUpDownIcon,
  GlobeIcon,
  SearchIcon,
} from "lucide-react"
import Link from "next/link"
import * as React from "react"

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { SidebarMenuButton } from "@/components/ui/sidebar"
import { useI18n } from "@/lib/i18n/client"
import type { Me } from "@/lib/types"

/**
 * Tenant switcher in the sidebar header (like Cloudflare's account switcher): search over all
 * tenants of all organizations, the current one checked, a link to the tenant list at the end.
 */
export function TenantSwitcher({ me, current }: { me: Me; current?: string }) {
  const { t } = useI18n()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const all = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, tenant: e.tenant }))
  )
  const active = all.find((e) => e.tenant.id === current) ?? all[0]
  const q = query.trim().toLowerCase()
  const matching = all.filter(
    (e) =>
      !q ||
      e.tenant.name.toLowerCase().includes(q) ||
      e.org.name.toLowerCase().includes(q) ||
      e.tenant.id.startsWith(q)
  )
  const groups = me.organizations
    .map((o) => ({
      org: o.organization,
      items: matching.filter((e) => e.org.id === o.organization.id),
    }))
    .filter((g) => g.items.length > 0)
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setQuery("")
      }}
    >
      <PopoverTrigger
        render={
          <SidebarMenuButton size="lg" aria-label={t("nav.switchTenant")} />
        }
      >
        <div className="flex aspect-square size-8 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
          <GlobeIcon className="size-4" />
        </div>
        <div className="grid flex-1 text-left text-sm leading-tight">
          <span className="truncate font-medium">
            {active?.tenant.name ?? "opngw"}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {active?.org.name}
          </span>
        </div>
        <ChevronsUpDownIcon className="ml-auto size-4" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-0 p-0">
        <div className="flex items-center gap-2 border-b px-3">
          <SearchIcon
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("tenants.search")}
            aria-label={t("tenants.search")}
            className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="max-h-80 overflow-y-auto p-1">
          {groups.length === 0 && (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              {t("search.empty")}
            </p>
          )}
          {groups.map((g) => (
            <div key={g.org.id} className="flex flex-col">
              {me.organizations.length > 1 && (
                <p className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">
                  {g.org.name}
                </p>
              )}
              {g.items.map((e) => (
                <Link
                  key={e.tenant.id}
                  href={`/t/${e.tenant.id}`}
                  onClick={() => setOpen(false)}
                  aria-current={e.tenant.id === active?.tenant.id}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {e.tenant.name}
                  </span>
                  {e.tenant.id === active?.tenant.id && (
                    <CheckIcon className="size-4" aria-hidden />
                  )}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <Link
          href="/settings/tenants"
          onClick={() => setOpen(false)}
          className="flex items-center justify-between border-t px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {t("tenants.all")}
          <ArrowRightIcon className="size-4" aria-hidden />
        </Link>
      </PopoverContent>
    </Popover>
  )
}
