"use client"

import {
  CheckIcon,
  ChevronsUpDownIcon,
  PlusIcon,
  SettingsIcon,
} from "lucide-react"
import Link from "next/link"
import { useParams, usePathname } from "next/navigation"

import { StatusDot } from "@/components/page/status-badge"
import { HelpButtons } from "@/components/shell/help-buttons"
import {
  SearchCommand,
  type SearchItem,
} from "@/components/shell/search-command"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { useI18n } from "@/lib/i18n/client"
import {
  accountItem,
  activeLink,
  type NavItem,
  organizationSettings,
  tenantNav,
} from "@/lib/nav"
import type { Me } from "@/lib/types"

/**
 * The bar above the page: sidebar toggle and the tenant on the left, the page's name in the
 * middle, "Create new" on the right.
 */
export function TopBar({ me }: { me: Me }) {
  const { tenant } = useParams<{ tenant?: string }>()
  const { t } = useI18n()
  const pathname = usePathname()
  const entry = me.organizations
    .flatMap((o) => o.tenants)
    .find((e) => e.tenant.id === tenant)
  const base = entry ? `/t/${entry.tenant.id}` : undefined
  const orgAdmin = me.organizations.some(
    (o) => o.role === "owner" || o.role === "admin"
  )
  // Without a tenant (account pages), the organization's settings still name their page.
  const settings: NavItem = {
    href: "/settings/tokens",
    label: "nav.settings",
    icon: SettingsIcon,
    children: organizationSettings(true),
  }
  const groups = [
    ...(entry && base
      ? tenantNav(base, entry.role === "admin", true)
      : [[settings]]),
    [accountItem()],
  ]
  const active = activeLink(groups, pathname)
  const tenants = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, ...e }))
  )
  const search: SearchItem[] = [
    ...[
      ...(entry && base
        ? tenantNav(base, entry.role === "admin", orgAdmin)
        : [[{ ...settings, children: organizationSettings(orgAdmin) }]]),
      [accountItem()],
    ]
      .flat()
      .flatMap((item) =>
        (item.children ?? [item]).map((link) => ({
          title: item.children
            ? `${t(item.label)} › ${t(link.label)}`
            : t(link.label),
          href: link.href,
          section: entry?.tenant.name ?? t("nav.account"),
        }))
      ),
    ...tenants
      .filter((e) => e.tenant.id !== entry?.tenant.id)
      .map((e) => ({
        title: `${e.tenant.name} (${e.org.name})`,
        href: `/t/${e.tenant.id}`,
        section: t("search.tenants"),
      })),
  ]
  const title = active ? t(active.link.label) : undefined
  return (
    <header className="sticky top-0 z-20 grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-md supports-[backdrop-filter]:bg-background/60 lg:px-4">
      <div className="flex min-w-0 items-center gap-1">
        <SidebarTrigger />
        {/* Account pages: the area's pages to switch between. */}
        {!entry && (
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
              {t("nav.account")}
              <ChevronsUpDownIcon className="text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-52">
              {(accountItem().children ?? []).map((link) => (
                <DropdownMenuItem
                  key={link.href}
                  render={<Link href={link.href} />}
                >
                  {t(link.label)}
                  {active?.link.href === link.href && (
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
        {/* The live view streams: a pulsing dot next to its name. */}
        {pathname.endsWith("/live") && <StatusDot tone="success" pulse />}
      </div>
      <div className="flex items-center justify-end gap-1.5">
        {base && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
              <PlusIcon data-icon="inline-start" />
              <span className="hidden sm:inline">{t("nav.createNew")}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <DropdownMenuItem render={<Link href={`${base}/applications`} />}>
                {t("apps.new")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href={`${base}/databases`} />}>
                {t("databases.newSqlite")}
              </DropdownMenuItem>
              <DropdownMenuItem
                render={<Link href={`${base}/databases?tab=postgres`} />}
              >
                {t("databases.newPostgres")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href={`${base}/storage`} />}>
                {t("storage.newBucket")}
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href={`${base}/api-keys`} />}>
                {t("apiKeys.new")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <SearchCommand items={search} />
        <HelpButtons />
      </div>
    </header>
  )
}
