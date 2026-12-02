"use client"

import Link from "next/link"
import { useParams, usePathname, useSearchParams } from "next/navigation"
import * as React from "react"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { useI18n } from "@/lib/i18n/client"
import type { Me } from "@/lib/types"

type Key = Parameters<ReturnType<typeof useI18n>["t"]>[0]

/** Where a page sits in the sidebar: section, optional sub menu, own label, tabs. */
interface Place {
  section?: Key
  group?: { label: Key; page: string }
  label: Key
  /** Tabs selected with ?tab=; the first one is the default. */
  tabs?: [string, Key][]
}

const PAGES: Record<string, Place> = {
  deployments: { label: "nav.deployments" },
  live: { label: "nav.live" },
  setup: { label: "setup.title" },
  apis: {
    section: "nav.traffic",
    group: { label: "nav.apiManagement", page: "apis" },
    label: "nav.apis",
  },
  routes: {
    section: "nav.traffic",
    group: { label: "nav.apiManagement", page: "apis" },
    label: "nav.routes",
  },
  targets: {
    section: "nav.traffic",
    group: { label: "nav.targetsGroup", page: "targets" },
    label: "nav.targets",
  },
  "target-pools": {
    section: "nav.traffic",
    group: { label: "nav.targetsGroup", page: "targets" },
    label: "nav.targetPools",
  },
  firewall: {
    section: "nav.security",
    label: "nav.firewall",
    tabs: [
      ["rules", "firewall.tabRules"],
      ["lists", "firewall.tabLists"],
      ["managed", "waf.tab"],
    ],
  },
  "security-events": { section: "nav.security", label: "nav.securityEvents" },
  "api-keys": { section: "nav.access", label: "nav.apiKeys" },
  directories: {
    section: "nav.access",
    group: { label: "nav.identity", page: "directories" },
    label: "nav.directories",
  },
  realms: {
    section: "nav.access",
    group: { label: "nav.identity", page: "directories" },
    label: "nav.realms",
  },
  sso: {
    section: "nav.access",
    group: { label: "nav.identity", page: "directories" },
    label: "nav.sso",
  },
  certificates: {
    section: "nav.access",
    label: "nav.certificates",
    tabs: [
      ["internal", "certs.tabInternal"],
      ["public", "certs.tabPublic"],
    ],
  },
  members: { section: "nav.manage", label: "nav.members" },
  traffic: { section: "nav.manage", label: "nav.trafficLog" },
  "log-exports": { section: "nav.manage", label: "nav.logExports" },
  audit: { section: "nav.manage", label: "nav.audit" },
  retention: { section: "nav.manage", label: "nav.retention" },
}

/**
 * Section › sub menu › page › tab, derived from the URL and mirroring the sidebar. Every level
 * that is a page of its own links there.
 */
export function HeaderBreadcrumb({ me }: { me: Me }) {
  const { t } = useI18n()
  const params = useParams<{ tenant?: string }>()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  if (pathname.startsWith("/settings")) {
    return (
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>{t("nav.settings")}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    )
  }
  const org = me.organizations.find((o) =>
    o.tenants.some((e) => e.tenant.id === params.tenant)
  )
  const tenant = org?.tenants.find((e) => e.tenant.id === params.tenant)?.tenant
  if (!org || !tenant) return null
  const base = `/t/${tenant.id}`
  const place = PAGES[pathname.split("/")[3] ?? ""]
  const tab = place?.tabs
    ? (place.tabs.find(([value]) => value === searchParams.get("tab")) ??
      place.tabs[0])
    : undefined
  const page = pathname.split("/")[3]

  // Each crumb: label, link (none for the current one), hidden on narrow screens. Organization
  // and tenant are shown by the switcher in the sidebar.
  const crumbs: { label: string; href?: string; narrow?: boolean }[] = place
    ? []
    : [{ label: t("nav.overview"), narrow: true }]
  if (place) {
    if (place.section) crumbs.push({ label: t(place.section) })
    if (place.group && place.group.page !== page) {
      crumbs.push({
        label: t(place.group.label),
        href: `${base}/${place.group.page}`,
      })
    } else if (place.group) {
      crumbs.push({ label: t(place.group.label) })
    }
    crumbs.push({
      label: t(place.label),
      href: tab ? `${base}/${page}` : undefined,
      narrow: true,
    })
    if (tab) crumbs.push({ label: t(tab[1]), narrow: true })
  }
  const last = crumbs.length - 1
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, i) => (
          <React.Fragment key={`${i}-${crumb.label}`}>
            {i > 0 && (
              <BreadcrumbSeparator
                className={crumb.narrow ? undefined : "hidden md:block"}
              />
            )}
            <BreadcrumbItem
              className={crumb.narrow ? undefined : "hidden md:inline-flex"}
            >
              {i === last ? (
                <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
              ) : crumb.href ? (
                <BreadcrumbLink render={<Link href={crumb.href} />}>
                  {crumb.label}
                </BreadcrumbLink>
              ) : (
                <span>{crumb.label}</span>
              )}
            </BreadcrumbItem>
          </React.Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
