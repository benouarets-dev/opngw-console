import {
  ActivityIcon,
  ArchiveXIcon,
  BoxesIcon,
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

/** A page in the navigation; `?tab=` links select a tab of their page. */
export interface NavLink {
  href: string
  label: MessageKey
}

/** A sidebar entry: a page, or a sub menu of pages (`children`). */
export interface NavItem extends NavLink {
  icon: LucideIcon
  children?: NavLink[]
}

export interface NavSection {
  label?: MessageKey
  items: NavItem[]
}

/**
 * The tenant console's navigation: the single source for the sidebar, the breadcrumb and the
 * quick search, so all three always name a page the same way.
 */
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
    // Low-level gateway building blocks: applications create their routes themselves, so these
    // are for APIs run elsewhere and stay folded until one of their pages is open.
    {
      label: "nav.gateway",
      items: [
        {
          href: `${base}/apis`,
          label: "nav.apiGateway",
          icon: BoxesIcon,
          children: [
            { href: `${base}/apis`, label: "nav.apis" },
            { href: `${base}/routes`, label: "nav.routes" },
            { href: `${base}/targets`, label: "nav.targets" },
            { href: `${base}/target-pools`, label: "nav.targetPools" },
            { href: `${base}/deployments`, label: "nav.rollout" },
          ],
        },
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

/** Pages reached from elsewhere (wizards), named in the breadcrumb but not in the sidebar. */
export const EXTRA_PAGES: Record<string, MessageKey> = {
  setup: "setup.title",
  deploy: "deploy.title",
}

/** Where a path sits in the navigation. */
export interface Place {
  section?: MessageKey
  /** The sub menu, when the page is one of its children. */
  group?: NavItem
  page: NavLink
  /** The selected tab, when the page's children are tabs (`?tab=`). */
  tab?: NavLink
  /** Path segments below the page (detail pages). */
  rest: string[]
}

/** Finds the page of `pathname` (and its `?tab=`): the navigation entry with the longest path. */
export function locate(
  sections: NavSection[],
  pathname: string,
  tab: string | null
): Place | undefined {
  let best: (Place & { length: number }) | undefined
  const consider = (
    link: NavLink,
    section: MessageKey | undefined,
    group?: NavItem
  ) => {
    const path = link.href.split("?")[0]
    const inside = pathname === path || pathname.startsWith(`${path}/`)
    // The overview matches its own path only, not every page of the tenant.
    if (!inside || (best && best.length >= path.length)) return
    if (inside && path.split("/").length === 3 && pathname !== path) return
    const rest = pathname.slice(path.length).split("/").filter(Boolean)
    best = { section, group, page: link, rest, length: path.length }
  }
  for (const section of sections) {
    for (const item of section.items) {
      if (!item.children) {
        consider(item, section.label)
        continue
      }
      const tabs = item.children.every((c) => c.href.includes("?tab="))
      if (tabs) {
        consider(item, section.label)
        if (best?.page === item) {
          const query = (c: NavLink) =>
            new URLSearchParams(c.href.split("?")[1]).get("tab")
          if (best.rest.length === 0) {
            best.tab =
              item.children.find((c) => query(c) === tab) ?? item.children[0]
          } else {
            // Detail pages of a tab live below the tab's name (`/databases/postgres/<id>`).
            best.tab = item.children.find((c) => query(c) === best?.rest[0])
            if (best.tab) best.rest = best.rest.slice(1)
          }
        }
      } else {
        for (const child of item.children) consider(child, section.label, item)
      }
    }
  }
  return best
}
