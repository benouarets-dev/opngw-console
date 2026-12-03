"use client"

import {
  ChevronRightIcon,
  ChevronsUpDownIcon,
  LogOutIcon,
  MoonIcon,
  SettingsIcon,
} from "lucide-react"
import Link from "next/link"
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation"
import { useTheme } from "next-themes"

import { setLocale, signOut, signOutEverywhere } from "@/app/actions"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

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
} from "@/components/ui/sidebar"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { CommandSearch, type SearchItem } from "@/components/command-search"
import { TenantSwitcher } from "@/components/tenant-switcher"
import { UserAvatar } from "@/components/user-avatar"
import { useI18n } from "@/lib/i18n/client"
import { type NavLink, type NavSection, tenantNav } from "@/lib/nav"
import type { Me } from "@/lib/types"

export function AppSidebar({ me }: { me: Me }) {
  const { t, locale } = useI18n()
  const { resolvedTheme, setTheme } = useTheme()
  const router = useRouter()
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
    const tabs = siblings.map((s) =>
      new URLSearchParams(s.href.split("?")[1]).get("tab")
    )
    // Detail pages of a tab live below the tab's name (`/databases/postgres/<id>`).
    const below = pathname.slice(path.length + 1).split("/")[0]
    const current =
      searchParams.get("tab") ?? (tabs.includes(below) ? below : tabs[0])
    return current === tab
  }

  return (
    <Sidebar collapsible="icon" variant="inset">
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
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
                <UserAvatar name={me.user.display_name} email={me.user.email} />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">
                    {me.user.display_name}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {me.user.email}
                  </span>
                </div>
                <ChevronsUpDownIcon className="ml-auto size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-60" align="end" side="top">
                <div className="flex items-center gap-2.5 px-2 py-1.5 text-left text-sm">
                  <UserAvatar
                    name={me.user.display_name}
                    email={me.user.email}
                  />
                  <div className="grid min-w-0 leading-tight">
                    <span className="truncate font-medium">
                      {me.user.display_name}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {me.user.email}
                    </span>
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem render={<Link href="/settings" />}>
                    <SettingsIcon />
                    {t("nav.settings")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() =>
                      setTheme(resolvedTheme === "dark" ? "light" : "dark")
                    }
                  >
                    <MoonIcon />
                    {t("nav.theme")}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t("nav.language")}</DropdownMenuLabel>
                  {(["de", "en"] as const).map((l) => (
                    <DropdownMenuItem
                      key={l}
                      disabled={l === locale}
                      onClick={() => {
                        const data = new FormData()
                        data.set("locale", l)
                        void setLocale(data).then(() => router.refresh())
                      }}
                    >
                      {l === "de" ? "Deutsch" : "English"}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void signOut()}>
                  <LogOutIcon />
                  {t("nav.signOut")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void signOutEverywhere()}>
                  <LogOutIcon />
                  {t("nav.signOutEverywhere")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
