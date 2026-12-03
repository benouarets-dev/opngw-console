import {
  ActivityIcon,
  ArchiveXIcon,
  ContainerIcon,
  DatabaseIcon,
  FileBadgeIcon,
  GitBranchIcon,
  HardDriveIcon,
  HistoryIcon,
  KeyRoundIcon,
  LayersIcon,
  LayoutDashboardIcon,
  type LucideIcon,
  ScrollTextIcon,
  SendIcon,
  SettingsIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SirenIcon,
  UsersIcon,
} from "lucide-react"

import type { MessageKey } from "@/lib/i18n"

// The tenant console's navigation: the one source for the sidebar, the breadcrumb and the quick
// search. Applications route themselves (ADR-0054); there are no hand-made routes, pools or APIs
// in the console (ADR-0082).

/** A page; links with `?tab=` select a tab of their page. */
export interface NavLink {
  href: string
  label: MessageKey
}

/** A sidebar entry: a page, or a group of pages or tabs (`children`). */
export interface NavItem extends NavLink {
  icon: LucideIcon
  children?: NavLink[]
}

export interface NavSection {
  label?: MessageKey
  items: NavItem[]
}

export function tenantNav(base: string, admin: boolean): NavSection[] {
  return [
    {
      items: [
        { href: base, label: "nav.overview", icon: LayoutDashboardIcon },
        {
          href: `${base}/applications`,
          label: "nav.applications",
          icon: LayersIcon,
        },
      ],
    },
    {
      label: "nav.hosting",
      items: [
        {
          href: `${base}/registry`,
          label: "nav.registry",
          icon: ContainerIcon,
        },
        {
          href: `${base}/databases`,
          label: "nav.databases",
          icon: DatabaseIcon,
          children: [
            {
              href: `${base}/databases?tab=sqlite`,
              label: "databases.tabSqlite",
            },
            {
              href: `${base}/databases?tab=postgres`,
              label: "databases.tabPostgres",
            },
          ],
        },
        {
          href: `${base}/storage`,
          label: "nav.storage",
          icon: HardDriveIcon,
          children: [
            { href: `${base}/storage`, label: "nav.buckets" },
            { href: `${base}/storage/keys`, label: "nav.storageKeys" },
          ],
        },
        { href: `${base}/github`, label: "nav.github", icon: GitBranchIcon },
      ],
    },
    {
      label: "nav.gateway",
      items: [
        {
          href: `${base}/certificates`,
          label: "nav.certificates",
          icon: FileBadgeIcon,
          children: [
            {
              href: `${base}/certificates?tab=internal`,
              label: "certs.tabInternal",
            },
            {
              href: `${base}/certificates?tab=public`,
              label: "certs.tabPublic",
            },
          ],
        },
      ],
    },
    {
      label: "nav.security",
      items: [
        {
          href: `${base}/firewall`,
          label: "nav.firewall",
          icon: ShieldAlertIcon,
          children: [
            { href: `${base}/firewall?tab=rules`, label: "firewall.tabRules" },
            { href: `${base}/firewall?tab=lists`, label: "firewall.tabLists" },
            { href: `${base}/firewall?tab=managed`, label: "waf.tab" },
          ],
        },
        {
          href: `${base}/security-events`,
          label: "nav.securityEvents",
          icon: SirenIcon,
        },
        { href: `${base}/api-keys`, label: "nav.apiKeys", icon: KeyRoundIcon },
        {
          href: `${base}/directories`,
          label: "nav.identity",
          icon: ShieldCheckIcon,
          children: [
            { href: `${base}/directories`, label: "nav.directories" },
            { href: `${base}/realms`, label: "nav.realms" },
            ...(admin
              ? [{ href: `${base}/sso`, label: "nav.sso" } as const]
              : []),
          ],
        },
      ],
    },
    {
      label: "nav.observe",
      items: [
        { href: `${base}/live`, label: "nav.live", icon: ActivityIcon },
        {
          href: `${base}/traffic`,
          label: "nav.trafficLog",
          icon: ScrollTextIcon,
        },
        { href: `${base}/audit`, label: "nav.audit", icon: HistoryIcon },
      ],
    },
    {
      label: "nav.manage",
      items: [
        ...(admin
          ? [
              {
                href: `${base}/members`,
                label: "nav.members",
                icon: UsersIcon,
              } as const,
              {
                href: `${base}/log-exports`,
                label: "nav.logExports",
                icon: SendIcon,
              } as const,
            ]
          : []),
        {
          href: `${base}/retention`,
          label: "nav.retention",
          icon: ArchiveXIcon,
        },
        { href: "/settings", label: "nav.settings", icon: SettingsIcon },
      ],
    },
  ]
}

/** Navigation without a tenant: only the account settings. */
export const NO_TENANT_NAV: NavSection[] = [
  {
    label: "nav.manage",
    items: [{ href: "/settings", label: "nav.settings", icon: SettingsIcon }],
  },
]

/** Pages reached from elsewhere (wizards), named in the breadcrumb but not in the sidebar. */
export const EXTRA_PAGES: Record<string, MessageKey> = {
  deploy: "deploy.title",
}

/** Where a path sits in the navigation. */
export interface Place {
  section?: MessageKey
  group?: NavItem
  page: NavLink
  tab?: NavLink
  /** Path segments below the page (detail pages). */
  rest: string[]
}

const pathOf = (href: string) => href.split("?")[0]
const tabOf = (href: string) =>
  new URLSearchParams(href.split("?")[1] ?? "").get("tab")

/** Whether all children of an item are tabs of one page (`?tab=`). */
export function isTabGroup(item: NavItem): boolean {
  return !!item.children?.every((c) => tabOf(c.href) !== null)
}

/**
 * The page of `pathname` (and its `?tab=`): the link with the longest matching path. The tenant
 * home matches only exactly. Detail pages of a tab group live below the tab's name
 * (`/databases/postgres/<id>`).
 */
export function locate(
  sections: NavSection[],
  pathname: string,
  tab: string | null
): Place | undefined {
  let best: (Place & { length: number }) | undefined
  for (const section of sections) {
    for (const item of section.items) {
      const tabs = isTabGroup(item)
      const links = item.children && !tabs ? item.children : [item]
      for (const link of links) {
        const path = pathOf(link.href)
        const home = path.split("/").length === 3
        const matches = home
          ? pathname === path
          : pathname === path || pathname.startsWith(`${path}/`)
        if (!matches || (best && best.length >= path.length)) continue
        const rest = pathname.slice(path.length).split("/").filter(Boolean)
        let selected: NavLink | undefined
        if (tabs && item.children) {
          const name = rest.length > 0 ? rest[0] : tab
          selected =
            item.children.find((c) => tabOf(c.href) === name) ??
            (rest.length === 0 ? item.children[0] : undefined)
          if (rest.length > 0 && selected) rest.shift()
        }
        best = {
          section: section.label,
          group: item.children && !tabs ? item : undefined,
          page: tabs ? item : link,
          tab: selected,
          rest,
          length: path.length,
        }
      }
    }
  }
  if (!best) return undefined
  return {
    section: best.section,
    group: best.group,
    page: best.page,
    tab: best.tab,
    rest: best.rest,
  }
}

/** Whether a nav link is the current page (and tab). */
export function isActive(
  href: string,
  pathname: string,
  tab: string | null,
  siblings: NavLink[] = []
): boolean {
  const path = pathOf(href)
  const linkTab = tabOf(href)
  const home = path.split("/").length === 3
  const exact =
    home ||
    path === "/settings" ||
    siblings.some(
      (s) => pathOf(s.href) !== path && pathOf(s.href).startsWith(`${path}/`)
    )
  const onPage = exact
    ? pathname === path
    : pathname === path || pathname.startsWith(`${path}/`)
  if (!onPage && !(linkTab && pathname.startsWith(`${path}/`))) return false
  if (!linkTab) return onPage
  const tabs = siblings.map((s) => tabOf(s.href))
  const below = pathname.slice(path.length + 1).split("/")[0]
  const current = tab ?? (tabs.includes(below) ? below : tabs[0])
  return current === linkTab
}
