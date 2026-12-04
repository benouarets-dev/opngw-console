"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"

import { OrgSwitcher as BaseOrgSwitcher } from "@/components/opngw/org-switcher"
import { useI18n } from "@/lib/i18n/client"
import type { Me } from "@/lib/types"

/**
 * @opngw/org-switcher over the signed-in person's organizations and tenants: owners and admins
 * get "New tenant" at the bottom, everybody else the list of all tenants.
 */
export function OrgSwitcher({
  me,
  current,
  plain,
}: {
  me: Me
  /** The current tenant's id. */
  current?: string
  plain?: boolean
}) {
  const { t } = useI18n()
  const router = useRouter()
  const admin = me.organizations.some(
    (o) => o.role === "owner" || o.role === "admin"
  )
  return (
    <BaseOrgSwitcher
      organizations={me.organizations.map((o) => ({
        id: o.organization.id,
        name: o.organization.name,
        tenants: o.tenants.map((e) => ({
          id: e.tenant.id,
          name: e.tenant.name,
          href: `/t/${e.tenant.id}`,
        })),
      }))}
      current={current}
      plain={plain}
      footer={
        admin
          ? {
              label: t("settings.newTenant"),
              hint: t("tenants.newHint"),
              href: "/settings/tenants/new",
              icon: "plus",
            }
          : {
              label: t("tenants.all"),
              href: "/settings/tenants",
              icon: "arrow",
            }
      }
      onNavigate={router.push}
      linkAs={Link}
      noTenant={t("nav.account")}
      switchLabel={t("nav.switchTenant")}
      findPlaceholder={t("tenants.find")}
      empty={t("search.empty")}
      singleHint={t("tenants.switchHint")}
    />
  )
}
