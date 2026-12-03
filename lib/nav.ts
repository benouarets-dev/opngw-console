import type { MessageKey } from "@/lib/i18n"

// Navigation of the console (Vercel style): sections as tabs under the top bar, the pages of a
// section as a sub-navigation on the left. One source for tabs, sub-navigation, breadcrumb-less
// headers and the quick search. Applications route themselves (ADR-0054); there are no hand-made
// routes, pools or APIs (ADR-0082).

/** A page of a section. `match` lists further path prefixes that belong to it. */
export interface NavPage {
  href: string
  label: MessageKey
  match?: string[]
}

/** A tab of the top navigation. */
export interface NavSection {
  key: string
  label: MessageKey
  href: string
  pages: NavPage[]
  /** Only the section's own path (the overview), not its sub-paths. */
  exact?: boolean
}

export function tenantSections(base: string, admin: boolean): NavSection[] {
  return [
    {
      key: "overview",
      label: "nav.overview",
      href: base,
      exact: true,
      pages: [{ href: base, label: "nav.overview" }],
    },
    {
      key: "applications",
      label: "nav.applications",
      href: `${base}/applications`,
      pages: [
        {
          href: `${base}/applications`,
          label: "nav.applications",
          match: [`${base}/deploy`],
        },
      ],
    },
    {
      key: "data",
      label: "nav.data",
      href: `${base}/databases`,
      pages: [
        { href: `${base}/databases`, label: "nav.databases" },
        { href: `${base}/storage`, label: "nav.buckets" },
        { href: `${base}/storage/keys`, label: "nav.storageKeys" },
        { href: `${base}/registry`, label: "nav.registry" },
      ],
    },
    {
      key: "security",
      label: "nav.security",
      href: `${base}/firewall`,
      pages: [
        { href: `${base}/firewall`, label: "nav.firewall" },
        { href: `${base}/security-events`, label: "nav.securityEvents" },
        { href: `${base}/api-keys`, label: "nav.apiKeys" },
        { href: `${base}/certificates`, label: "nav.certificates" },
        { href: `${base}/directories`, label: "nav.directories" },
        { href: `${base}/realms`, label: "nav.realms" },
        ...(admin ? [{ href: `${base}/sso`, label: "nav.sso" } as const] : []),
      ],
    },
    {
      key: "observability",
      label: "nav.observability",
      href: `${base}/live`,
      pages: [
        { href: `${base}/live`, label: "nav.live" },
        { href: `${base}/traffic`, label: "nav.trafficLog" },
        { href: `${base}/audit`, label: "nav.audit" },
      ],
    },
    {
      key: "settings",
      label: "nav.settings",
      href: admin ? `${base}/members` : `${base}/github`,
      pages: [
        ...(admin
          ? [
              { href: `${base}/members`, label: "nav.members" } as const,
              { href: `${base}/log-exports`, label: "nav.logExports" } as const,
            ]
          : []),
        { href: `${base}/github`, label: "nav.github" },
        { href: `${base}/retention`, label: "nav.retention" },
      ],
    },
  ]
}

/** The account settings (`/settings`): the person, then their organizations and tenants. */
export function accountSections(orgAdmin: boolean): NavSection[] {
  return [
    {
      key: "account",
      label: "nav.account",
      href: "/settings",
      pages: [
        { href: "/settings", label: "settings.general" },
        { href: "/settings/security", label: "settings.security" },
        { href: "/settings/sessions", label: "sessions.title" },
        { href: "/settings/tokens", label: "tokens.title" },
        ...(orgAdmin
          ? [
              { href: "/settings/members", label: "settings.members" } as const,
              { href: "/settings/domains", label: "domains.title" } as const,
            ]
          : []),
        { href: "/settings/tenants", label: "settings.tenants" },
      ],
    },
  ]
}

const under = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`)

/** The section of a path. */
export function currentSection(
  sections: NavSection[],
  pathname: string
): NavSection | undefined {
  let best: { section: NavSection; length: number } | undefined
  for (const section of sections) {
    for (const page of section.pages) {
      for (const path of [page.href, ...(page.match ?? [])]) {
        const hit = section.exact ? pathname === path : under(pathname, path)
        if (hit && (!best || path.length > best.length))
          best = { section, length: path.length }
      }
    }
  }
  return best?.section
}

/** The page of a section a path belongs to (longest prefix). */
export function currentPage(
  section: NavSection,
  pathname: string
): NavPage | undefined {
  let best: { page: NavPage; length: number } | undefined
  for (const page of section.pages) {
    for (const path of [page.href, ...(page.match ?? [])]) {
      const hit = section.exact ? pathname === path : under(pathname, path)
      if (hit && (!best || path.length > best.length))
        best = { page, length: path.length }
    }
  }
  return best?.page
}
