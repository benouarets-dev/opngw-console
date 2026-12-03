import {
  ActivityIcon,
  BoxIcon,
  DatabaseIcon,
  LayersIcon,
  LayoutGridIcon,
  type LucideIcon,
  SettingsIcon,
  ShieldIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react"

import type { MessageKey } from "@/lib/i18n"

// The console's navigation (Vercel / Supabase dashboards, 2026): one sidebar that never changes its
// shape — a flat list in groups separated by dividers, entries with a chevron fold their pages in
// and out. One source for the sidebar, the page title in the top bar and the quick search.
// Applications route themselves (ADR-0054); no hand-made routes, pools or APIs (ADR-0082).

export interface NavLink {
  href: string
  label: MessageKey
  /** Further path prefixes that belong to this link (wizards, detail pages elsewhere). */
  match?: string[]
}

export interface NavItem extends NavLink {
  icon: LucideIcon
  /** Pages that fold in and out under the entry. */
  children?: NavLink[]
}

/** Groups of entries; the sidebar draws a divider between groups. */
export function tenantNav(base: string, admin: boolean): NavItem[][] {
  return [
    [
      { href: base, label: "nav.overview", icon: LayoutGridIcon },
      {
        href: `${base}/applications`,
        label: "nav.applications",
        icon: LayersIcon,
        match: [`${base}/deploy`],
      },
    ],
    [
      {
        href: `${base}/databases`,
        label: "nav.data",
        icon: DatabaseIcon,
        children: [
          { href: `${base}/databases`, label: "nav.databases" },
          { href: `${base}/storage`, label: "nav.buckets" },
          { href: `${base}/storage/keys`, label: "nav.storageKeys" },
        ],
      },
      { href: `${base}/registry`, label: "nav.registry", icon: BoxIcon },
      {
        href: `${base}/firewall`,
        label: "nav.security",
        icon: ShieldIcon,
        children: [
          { href: `${base}/firewall`, label: "nav.firewall" },
          { href: `${base}/api-keys`, label: "nav.apiKeys" },
          { href: `${base}/certificates`, label: "nav.certificates" },
        ],
      },
      {
        href: `${base}/directories`,
        label: "nav.identity",
        icon: UsersIcon,
        children: [
          { href: `${base}/directories`, label: "nav.directories" },
          { href: `${base}/realms`, label: "nav.realms" },
          ...(admin
            ? [{ href: `${base}/sso`, label: "nav.sso" } as const]
            : []),
        ],
      },
      {
        href: `${base}/live`,
        label: "nav.observability",
        icon: ActivityIcon,
        children: [
          { href: `${base}/live`, label: "nav.live" },
          { href: `${base}/traffic`, label: "nav.trafficLog" },
          { href: `${base}/security-events`, label: "nav.securityEvents" },
          { href: `${base}/audit`, label: "nav.audit" },
        ],
      },
    ],
    [
      {
        href: admin ? `${base}/members` : `${base}/retention`,
        label: "nav.settings",
        icon: SettingsIcon,
        children: [
          ...(admin
            ? [
                { href: `${base}/members`, label: "nav.members" } as const,
                {
                  href: `${base}/log-exports`,
                  label: "nav.logExports",
                } as const,
              ]
            : []),
          { href: `${base}/retention`, label: "nav.retention" },
        ],
      },
    ],
  ]
}

/**
 * Everything of the person and the organization, folded under one entry at the end: profile,
 * sign-in, sessions, then API tokens, members, domains and tenants (Settings is the tenant's).
 */
export function accountItem(orgAdmin: boolean, base?: string): NavItem {
  return {
    href: "/settings",
    label: "nav.account",
    icon: UserCogIcon,
    children: [
      { href: "/settings", label: "settings.general" },
      { href: "/settings/security", label: "settings.security" },
      { href: "/settings/sessions", label: "sessions.title" },
      // The GitHub connection is the person's; the control plane still binds it to a tenant.
      ...(base
        ? [{ href: `${base}/github`, label: "nav.github" } as const]
        : []),
      ...organizationSettings(orgAdmin),
    ],
  }
}

/** The organization's part of the account: API tokens, members and domains (owners and admins), tenants. */
export function organizationSettings(orgAdmin: boolean): NavLink[] {
  return [
    { href: "/settings/tokens", label: "tokens.title" },
    ...(orgAdmin
      ? [
          { href: "/settings/members", label: "nav.orgMembers" } as const,
          { href: "/settings/domains", label: "domains.title" } as const,
        ]
      : []),
    { href: "/settings/tenants", label: "settings.tenants" },
  ]
}

const under = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`)

/** The link a path belongs to: the longest matching path; the tenant home matches only itself. */
export function activeLink(
  groups: NavItem[][],
  pathname: string
): { item: NavItem; link: NavLink } | undefined {
  let best: { item: NavItem; link: NavLink; length: number } | undefined
  for (const item of groups.flat()) {
    for (const link of item.children ?? [item]) {
      for (const path of [link.href, ...(link.match ?? [])]) {
        const home = /^\/t\/[^/]+$/.test(path) || path === "/settings"
        const hit = home ? pathname === path : under(pathname, path)
        if (hit && (!best || path.length > best.length))
          best = { item, link, length: path.length }
      }
    }
  }
  return best && { item: best.item, link: best.link }
}
