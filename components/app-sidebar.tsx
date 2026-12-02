"use client"

import {
  ActivityIcon,
  ArchiveXIcon,
  BoxesIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  DatabaseIcon,
  FileBadgeIcon,
  GitBranchIcon,
  GlobeIcon,
  HardDriveIcon,
  HistoryIcon,
  KeyRoundIcon,
  LayersIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MoonIcon,
  RocketIcon,
  ScrollTextIcon,
  SendIcon,
  SettingsIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SirenIcon,
  UsersIcon,
  WaypointsIcon,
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
import type { Me } from "@/lib/types"

export function AppSidebar({ me }: { me: Me }) {
  const { t, locale } = useI18n()
  const params = useParams<{ tenant?: string }>()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { resolvedTheme, setTheme } = useTheme()
  const router = useRouter()

  const tenants = me.organizations.flatMap((o) =>
    o.tenants.map((e) => ({ org: o.organization, ...e }))
  )
  const current =
    tenants.find((e) => e.tenant.id === params.tenant) ?? tenants[0]
  const base = current ? `/t/${current.tenant.id}` : undefined

  type NavLink = { href: string; label: string }
  type NavItem = NavLink & { icon: typeof GlobeIcon; children?: NavLink[] }
  const settings: NavItem = {
    href: "/settings",
    label: t("nav.settings"),
    icon: SettingsIcon,
  }
  // Sections and sub menus like the Cloudflare dashboard.
  const sections: { label?: string; items: NavItem[] }[] = base
    ? [
        {
          items: [
            { href: base, label: t("nav.overview"), icon: LayoutDashboardIcon },
            { href: `${base}/live`, label: t("nav.live"), icon: ActivityIcon },
            {
              href: `${base}/deployments`,
              label: t("nav.deployments"),
              icon: RocketIcon,
            },
          ],
        },
        {
          label: t("nav.hosting"),
          items: [
            {
              href: `${base}/applications`,
              label: t("nav.applications"),
              icon: LayersIcon,
            },
            {
              href: `${base}/apis`,
              label: t("nav.apiManagement"),
              icon: BoxesIcon,
              children: [
                { href: `${base}/apis`, label: t("nav.apis") },
                { href: `${base}/routes`, label: t("nav.routes") },
              ],
            },
            {
              href: `${base}/targets`,
              label: t("nav.targetsGroup"),
              icon: WaypointsIcon,
              children: [
                { href: `${base}/targets`, label: t("nav.targets") },
                { href: `${base}/target-pools`, label: t("nav.targetPools") },
              ],
            },
            {
              href: `${base}/databases`,
              label: t("nav.databases"),
              icon: DatabaseIcon,
            },
            {
              href: `${base}/storage`,
              label: t("nav.storage"),
              icon: HardDriveIcon,
              children: [
                { href: `${base}/storage`, label: t("nav.buckets") },
                { href: `${base}/storage/keys`, label: t("nav.storageKeys") },
              ],
            },
            {
              href: `${base}/github`,
              label: t("nav.github"),
              icon: GitBranchIcon,
            },
          ],
        },
        {
          label: t("nav.security"),
          items: [
            {
              href: `${base}/firewall`,
              label: t("nav.firewall"),
              icon: ShieldAlertIcon,
              children: [
                {
                  href: `${base}/firewall?tab=rules`,
                  label: t("firewall.tabRules"),
                },
                {
                  href: `${base}/firewall?tab=lists`,
                  label: t("firewall.tabLists"),
                },
                {
                  href: `${base}/firewall?tab=managed`,
                  label: t("waf.tab"),
                },
              ],
            },
            {
              href: `${base}/security-events`,
              label: t("nav.securityEvents"),
              icon: SirenIcon,
            },
          ],
        },
        {
          label: t("nav.access"),
          items: [
            {
              href: `${base}/api-keys`,
              label: t("nav.apiKeys"),
              icon: KeyRoundIcon,
            },
            {
              href: `${base}/directories`,
              label: t("nav.identity"),
              icon: ShieldCheckIcon,
              children: [
                { href: `${base}/directories`, label: t("nav.directories") },
                { href: `${base}/realms`, label: t("nav.realms") },
                ...(current?.role === "admin"
                  ? [{ href: `${base}/sso`, label: t("nav.sso") }]
                  : []),
              ],
            },
            {
              href: `${base}/certificates`,
              label: t("nav.certificates"),
              icon: FileBadgeIcon,
              children: [
                {
                  href: `${base}/certificates?tab=internal`,
                  label: t("certs.tabInternal"),
                },
                {
                  href: `${base}/certificates?tab=public`,
                  label: t("certs.tabPublic"),
                },
              ],
            },
          ],
        },
        {
          label: t("nav.manage"),
          items: [
            ...(current?.role === "admin"
              ? [
                  {
                    href: `${base}/members`,
                    label: t("nav.members"),
                    icon: UsersIcon,
                  },
                ]
              : []),
            {
              href: `${base}/traffic`,
              label: t("nav.trafficLog"),
              icon: ScrollTextIcon,
            },
            ...(current?.role === "admin"
              ? [
                  {
                    href: `${base}/log-exports`,
                    label: t("nav.logExports"),
                    icon: SendIcon,
                  },
                ]
              : []),
            { href: `${base}/audit`, label: t("nav.audit"), icon: HistoryIcon },
            {
              href: `${base}/retention`,
              label: t("nav.retention"),
              icon: ArchiveXIcon,
            },
            settings,
          ],
        },
      ]
    : [{ label: t("nav.manage"), items: [settings] }]
  const searchItems: SearchItem[] = [
    ...sections.flatMap((section) =>
      section.items.flatMap((item) =>
        (item.children ?? [item]).map((link) => ({
          title: item.children ? `${item.label} › ${link.label}` : link.label,
          href: link.href,
          section: section.label ?? current?.tenant.name ?? "opngw",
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
    const exact = path === base || path === "/settings"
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
              <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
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
                            tooltip={item.label}
                            className="group/collapsible"
                          />
                        }
                      >
                        <item.icon />
                        <span>{item.label}</span>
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
                                <span>{child.label}</span>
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
                        tooltip={item.label}
                        render={<Link href={item.href} />}
                      >
                        <item.icon />
                        <span>{item.label}</span>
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
