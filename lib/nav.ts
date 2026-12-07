import {
  ActivityIcon,
  BoxIcon,
  ChartColumnIcon,
  DatabaseIcon,
  LayersIcon,
  LayoutGridIcon,
  type LucideIcon,
  MailIcon,
  RadioTowerIcon,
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
          { href: `${base}/storage/images`, label: "nav.images" },
          // Videos, uploads and playback (ADR-0131).
          { href: `${base}/stream`, label: "nav.stream" },
        ],
      },
      {
        href: `${base}/registry`,
        label: "nav.registry",
        icon: BoxIcon,
        children: [
          { href: `${base}/registry`, label: "nav.registryImages" },
          // Logins for external registries builds push to (opngw ADR-0167).
          {
            href: `${base}/container-registries`,
            label: "nav.containerRegistries",
          },
        ],
      },
      {
        href: `${base}/email`,
        label: "nav.email",
        icon: MailIcon,
        children: [
          { href: `${base}/email`, label: "nav.emailDomains" },
          { href: `${base}/email/keys`, label: "nav.emailKeys" },
          { href: `${base}/email/messages`, label: "nav.emailMessages" },
          { href: `${base}/email/events`, label: "nav.emailEvents" },
          { href: `${base}/email/metrics`, label: "nav.emailMetrics" },
          {
            href: `${base}/email/suppressions`,
            label: "nav.emailSuppressions",
          },
          { href: `${base}/email/webhooks`, label: "nav.emailWebhooks" },
          { href: `${base}/email/routing`, label: "nav.emailRouting" },
          {
            href: `${base}/email/routing/destinations`,
            label: "nav.emailDestinations",
          },
          {
            href: `${base}/email/routing/activity`,
            label: "nav.emailActivity",
          },
        ],
      },
      {
        // TURN keys and usage (opngw ADR-0154).
        href: `${base}/realtime`,
        label: "nav.realtime",
        icon: RadioTowerIcon,
        children: [
          { href: `${base}/realtime`, label: "nav.turnKeys" },
          { href: `${base}/realtime/apps`, label: "nav.realtimeApps" },
          { href: `${base}/realtime/sessions`, label: "nav.realtimeSessions" },
          { href: `${base}/realtime/meetings`, label: "nav.realtimeMeetings" },
          { href: `${base}/realtime/usage`, label: "nav.realtimeUsage" },
        ],
      },
      {
        // Datasets and the SQL API of Analytics Engine (opngw ADR-0140).
        href: `${base}/analytics-engine`,
        label: "nav.analytics",
        icon: ChartColumnIcon,
        children: [
          {
            href: `${base}/analytics-engine`,
            label: "nav.analyticsDatasets",
            match: [`${base}/analytics-engine/datasets`],
          },
          { href: `${base}/analytics-engine/sql`, label: "nav.analyticsSql" },
        ],
      },
      {
        href: `${base}/firewall`,
        label: "nav.security",
        icon: ShieldIcon,
        children: [
          { href: `${base}/firewall`, label: "nav.firewall" },
          // Proof-of-work widgets for forms (opngw ADR-0160).
          { href: `${base}/turnstile`, label: "nav.turnstile" },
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
          // Limits of the tenant's browser sessions (ADR-0130).
          { href: `${base}/browser`, label: "nav.browser" },
          // Usage of the period; with billing on also plan, invoices and payment (ADR-0110).
          { href: `${base}/billing`, label: "nav.billing" },
        ],
      },
    ],
  ]
}

/**
 * Everything of the person and the organization, folded under one entry at the end: profile,
 * sign-in, sessions, GitHub, then API tokens, members, domains and tenants (Settings is the
 * tenant's).
 */
export function accountItem(orgAdmin: boolean): NavItem {
  return {
    href: "/settings",
    label: "nav.account",
    icon: UserCogIcon,
    children: [
      { href: "/settings", label: "settings.general" },
      { href: "/settings/security", label: "settings.security" },
      { href: "/settings/sessions", label: "sessions.title" },
      // The person's own GitHub connections and those of their organizations (ADR-0084).
      { href: "/settings/github", label: "nav.github" },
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
