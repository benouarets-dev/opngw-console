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
import { EXTRA_PAGES, locate, tenantNav } from "@/lib/nav"
import type { Me } from "@/lib/types"

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i

/**
 * Section › sub menu › page › tab or detail, derived from the URL with the sidebar's own
 * navigation model. Every level that is a page of its own links there.
 */
export function HeaderBreadcrumb({ me }: { me: Me }) {
  const { t } = useI18n()
  const params = useParams<{ tenant?: string }>()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const entry = me.organizations
    .flatMap((o) => o.tenants)
    .find((e) => e.tenant.id === params.tenant)

  // Each crumb: label, link (none for the current one), hidden on narrow screens. Organization
  // and tenant are shown by the switcher in the sidebar.
  const crumbs: { label: string; href?: string; narrow?: boolean }[] = []
  if (pathname.startsWith("/settings")) {
    crumbs.push({ label: t("nav.settings"), narrow: true })
  } else if (entry) {
    const base = `/t/${entry.tenant.id}`
    const extra = EXTRA_PAGES[pathname.split("/")[3] ?? ""]
    const place = extra
      ? undefined
      : locate(
          tenantNav(base, entry.role === "admin"),
          pathname,
          searchParams.get("tab")
        )
    if (extra) crumbs.push({ label: t(extra), narrow: true })
    if (place) {
      if (place.section) crumbs.push({ label: t(place.section) })
      if (place.group) {
        crumbs.push({
          label: t(place.group.label),
          href:
            place.group.href === place.page.href ? undefined : place.group.href,
        })
      }
      const deeper = place.tab || place.rest.length > 0
      crumbs.push({
        label: t(place.page.label),
        href: deeper ? place.page.href.split("?")[0] : undefined,
        narrow: true,
      })
      if (place.tab) {
        crumbs.push({
          label: t(place.tab.label),
          href: place.rest.length > 0 ? place.tab.href : undefined,
          narrow: true,
        })
      }
      if (place.rest.length > 0) {
        const segment = decodeURIComponent(place.rest[0])
        crumbs.push({
          label: ID.test(segment) ? t("nav.details") : segment,
          narrow: true,
        })
      }
    }
  }
  if (crumbs.length === 0) return null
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
