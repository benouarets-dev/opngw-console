"use client"

import { ChevronRightIcon } from "lucide-react"
import Link from "next/link"
import { useParams, usePathname, useSearchParams } from "next/navigation"

import { NavUser } from "@/components/shell/nav-user"
import {
  SearchCommand,
  type SearchItem,
} from "@/components/shell/search-command"
import { TeamSwitcher } from "@/components/shell/team-switcher"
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
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { useI18n } from "@/lib/i18n/client"
import { NO_TENANT_NAV, isActive, tenantNav } from "@/lib/nav"
import type { Me } from "@/lib/types"

/** The console's sidebar (shadcn sidebar-07): tenant switcher, search, navigation, account. */
export function AppSidebar({ me }: { me: Me }) {
  const { t } = useI18n()
  const params = useParams<{ tenant?: string }>()
  const pathname = usePathname()
  const tab = useSearchParams().get("tab")
  const tenants = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, ...e }))
  )
  const current =
    tenants.find((e) => e.tenant.id === params.tenant) ?? tenants[0]
  const sections = current
    ? tenantNav(`/t/${current.tenant.id}`, current.role === "admin")
    : NO_TENANT_NAV
  const search: SearchItem[] = [
    ...sections.flatMap((section) =>
      section.items.flatMap((item) =>
        (item.children ?? [item]).map((link) => ({
          title: item.children
            ? `${t(item.label)} › ${t(link.label)}`
            : t(link.label),
          href: link.href,
          section: section.label
            ? t(section.label)
            : (current?.tenant.name ?? "opngw"),
        }))
      )
    ),
    ...tenants
      .filter((e) => e.tenant.id !== current?.tenant.id)
      .map((e) => ({
        title: `${e.tenant.name} (${e.org.name})`,
        href: `/t/${e.tenant.id}`,
        section: t("search.tenants"),
      })),
  ]

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader>
        <TeamSwitcher me={me} current={current?.tenant.id} />
        <SidebarMenu>
          <SidebarMenuItem>
            <SearchCommand items={search} />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {sections.map((section, index) => (
          <SidebarGroup key={section.label ?? index}>
            {section.label && (
              <SidebarGroupLabel>{t(section.label)}</SidebarGroupLabel>
            )}
            <SidebarMenu>
              {section.items.map((item) => {
                if (!item.children) {
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={isActive(item.href, pathname, tab)}
                        tooltip={t(item.label)}
                        render={<Link href={item.href} />}
                      >
                        <item.icon />
                        <span>{t(item.label)}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                }
                const open = item.children.some((c) =>
                  isActive(c.href, pathname, tab, item.children)
                )
                return (
                  <Collapsible
                    key={item.label}
                    defaultOpen={open}
                    className="group/collapsible"
                    render={<SidebarMenuItem />}
                  >
                    <CollapsibleTrigger
                      render={<SidebarMenuButton tooltip={t(item.label)} />}
                    >
                      <item.icon />
                      <span>{t(item.label)}</span>
                      <ChevronRightIcon className="ml-auto transition-transform duration-200 group-data-open/collapsible:rotate-90" />
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        {item.children.map((child) => (
                          <SidebarMenuSubItem key={child.href}>
                            <SidebarMenuSubButton
                              isActive={isActive(
                                child.href,
                                pathname,
                                tab,
                                item.children
                              )}
                              render={<Link href={child.href} />}
                            >
                              <span>{t(child.label)}</span>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </Collapsible>
                )
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={me.user} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
