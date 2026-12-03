"use client"

import { ChevronRightIcon } from "lucide-react"
import Link from "next/link"
import { useParams, usePathname } from "next/navigation"

import { OrgSwitcher } from "@/components/shell/org-switcher"
import {
  SearchCommand,
  type SearchItem,
} from "@/components/shell/search-command"
import { UserMenu } from "@/components/shell/user-menu"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { useI18n } from "@/lib/i18n/client"
import { type NavItem, accountItem, activeLink, tenantNav } from "@/lib/nav"
import type { Me } from "@/lib/types"

/**
 * The console's sidebar (Vercel / Supabase 2026): organization on top, "Find", one fixed list of
 * entries in groups — entries with pages fold them in and out — and the person at the bottom.
 */
export function AppSidebar({ me }: { me: Me }) {
  const { tenant } = useParams<{ tenant?: string }>()
  const { t } = useI18n()
  const pathname = usePathname()
  const tenants = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, ...e }))
  )
  const entry = tenants.find((e) => e.tenant.id === tenant) ?? tenants[0]
  const orgAdmin = me.organizations.some(
    (o) => o.role === "owner" || o.role === "admin"
  )
  const groups: NavItem[][] = [
    ...(entry
      ? tenantNav(`/t/${entry.tenant.id}`, entry.role === "admin")
      : []),
    [accountItem(orgAdmin)],
  ]
  const active = activeLink(groups, pathname)

  const search: SearchItem[] = [
    ...groups.flat().flatMap((item) =>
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

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <OrgSwitcher me={me} current={entry?.tenant.id} />
        <SidebarMenu>
          <SidebarMenuItem className="group-data-[collapsible=icon]:hidden">
            <SearchCommand items={search} />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group, index) => (
          <div key={index} className="contents">
            {index > 0 && <SidebarSeparator className="mx-0" />}
            <SidebarGroup>
              <SidebarMenu>
                {group.map((item) =>
                  item.children ? (
                    <Collapsible
                      key={item.label}
                      defaultOpen={active?.item === item}
                      className="group/collapsible"
                      render={<SidebarMenuItem />}
                    >
                      <CollapsibleTrigger
                        render={
                          <SidebarMenuButton
                            tooltip={t(item.label)}
                            isActive={active?.item === item}
                          />
                        }
                      >
                        <item.icon />
                        <span>{t(item.label)}</span>
                        <ChevronRightIcon className="ml-auto text-muted-foreground transition-transform duration-200 group-data-open/collapsible:rotate-90" />
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {item.children.map((child) => (
                            <SidebarMenuSubItem key={child.href}>
                              <SidebarMenuSubButton
                                isActive={active?.link === child}
                                render={<Link href={child.href} />}
                              >
                                <span>{t(child.label)}</span>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </Collapsible>
                  ) : (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={active?.item === item}
                        tooltip={t(item.label)}
                        render={<Link href={item.href} />}
                      >
                        <item.icon />
                        <span>{t(item.label)}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                )}
              </SidebarMenu>
            </SidebarGroup>
          </div>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <UserMenu user={me.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
