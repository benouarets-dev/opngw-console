"use client"

import { ChevronRightIcon, SettingsIcon } from "lucide-react"
import Link from "next/link"
import { useParams, usePathname, useSearchParams } from "next/navigation"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { CommandSearch, type SearchItem } from "@/components/command-search"
import { TenantSwitcher } from "@/components/tenant-switcher"
import { useI18n } from "@/lib/i18n/client"
import { type NavLink, type NavSection, tenantNav } from "@/lib/nav"
import type { Me } from "@/lib/types"

export function AppSidebar({ me }: { me: Me }) {
  const { t } = useI18n()
  const params = useParams<{ tenant?: string }>()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const tenants = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, ...e }))
  )
  const current =
    tenants.find((e) => e.tenant.id === params.tenant) ?? tenants[0]
  const base = current ? `/t/${current.tenant.id}` : undefined
  // Sections and sub menus like the Cloudflare dashboard.
  const sections: NavSection[] = base
    ? tenantNav(base, current?.role === "admin")
    : [
        {
          label: "nav.manage",
          items: [
            { href: "/settings", label: "nav.settings", icon: SettingsIcon },
          ],
        },
      ]
  const searchItems: SearchItem[] = [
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
  // A link is active on its page; links with ?tab= only on that tab (the first tab by default).
  const active = (href: string, siblings: NavLink[] = []) => {
    const [path, query] = href.split("?")
    const exact =
      path === base ||
      path === "/settings" ||
      siblings.some(
        (s) =>
          s.href.split("?")[0] !== path &&
          s.href.split("?")[0].startsWith(`${path}/`)
      )
    if (exact ? pathname !== path : !pathname.startsWith(path)) return false
    if (!query) return true
    const tab = new URLSearchParams(query).get("tab")
    const first = new URLSearchParams(siblings[0]?.href.split("?")[1]).get(
      "tab"
    )
    return (searchParams.get("tab") ?? first) === tab
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <TenantSwitcher me={me} current={current?.tenant.id} />
          </SidebarMenuItem>
        </SidebarMenu>
        <CommandSearch items={searchItems} />
      </SidebarHeader>
      <SidebarContent>
        {sections.map((section, index) => (
          <SidebarGroup key={section.label ?? index}>
            {section.label && (
              <SidebarGroupLabel>{t(section.label)}</SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) =>
                  item.children ? (
                    <Collapsible
                      key={item.label}
                      defaultOpen={item.children.some((c) =>
                        active(c.href, item.children)
                      )}
                      render={<SidebarMenuItem />}
                    >
                      <CollapsibleTrigger
                        render={
                          <SidebarMenuButton
                            tooltip={t(item.label)}
                            className="group/collapsible"
                          />
                        }
                      >
                        <item.icon />
                        <span>{t(item.label)}</span>
                        <ChevronRightIcon className="ml-auto transition-transform group-data-[panel-open]/collapsible:rotate-90" />
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {item.children.map((child) => (
                            <SidebarMenuSubItem key={child.href}>
                              <SidebarMenuSubButton
                                isActive={active(child.href, item.children)}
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
                        isActive={active(item.href)}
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
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="border-t">
        <SidebarTrigger aria-label={t("nav.toggleSidebar")} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
