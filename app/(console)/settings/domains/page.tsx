import { GlobeIcon } from "lucide-react"
import type { Metadata } from "next"

import { NewButton } from "@/components/page/new-button"
import { DataTable } from "@/components/page/data-table"
import { SelectField } from "@/components/page/fields"
import { NameCell } from "@/components/page/name-cell"
import { PageHeader } from "@/components/page/page-header"
import { RowActions } from "@/components/page/row-actions"
import { StatusBadge } from "@/components/page/status-badge"
import { SecretValue } from "@/components/page/secret-value"
import { SectionCard } from "@/components/page/section-card"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { TENANT_ROLES } from "@/lib/roles"
import { getMe } from "@/lib/session"
import type { OrgDomain } from "@/lib/types"

import { removeDomain, setDomainHome, verifyDomain } from "../actions"

export const metadata: Metadata = { title: "Domains" }

/**
 * Domains of the organizations the user manages (ADR-0043): proven with a DNS TXT record; a
 * verified domain with a home tenant lets its people sign in through that tenant's IdP and become
 * members on their first sign-in.
 */
export default async function DomainsSettings() {
  const [me, t] = await Promise.all([getMe(), getT()])
  const managed = me.organizations.filter(
    (o) => o.role === "owner" || o.role === "admin"
  )
  const domains = await Promise.all(
    managed.map((o) =>
      load<OrgDomain[]>(`/organizations/${o.organization.id}/domains`)
    )
  )
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <PageHeader title={t("domains.title")} description={t("domains.hint")}>
        {managed.length > 0 && (
          <NewButton href="/settings/domains/new">{t("domains.add")}</NewButton>
        )}
      </PageHeader>
      {managed.map((o, i) => (
        <SectionCard key={o.organization.id} title={o.organization.name} flush>
          <DataTable
            bare
            id="domains"
            columns={[
              { id: "domain", header: t("domains.domain"), sortable: true },
              { id: "status", header: t("domains.status") },
              { id: "home", header: t("domains.home") },
              { id: "actions", header: "", align: "right", className: "w-0" },
            ]}
            empty={t("domains.empty")}
            rows={domains[i].map((d) => {
              const home = o.tenants.find((e) => e.tenant.id === d.tenant_id)
              const org = o.organization.id
              return {
                id: d.domain,
                sortValues: { domain: d.domain },
                cells: {
                  domain: <NameCell icon={GlobeIcon}>{d.domain}</NameCell>,
                  status: d.verified_at ? (
                    <StatusBadge tone="success">
                      {t("domains.verified")}
                    </StatusBadge>
                  ) : (
                    <div className="flex max-w-md flex-col gap-1.5">
                      <StatusBadge tone="warning" className="w-fit">
                        {t("domains.pending")}
                      </StatusBadge>
                      <span className="text-xs text-muted-foreground">
                        {t("domains.record")}
                      </span>
                      <code className="text-xs break-all">{d.record_name}</code>
                      <SecretValue value={d.record_value} />
                    </div>
                  ),
                  home:
                    home && d.tenant_role ? (
                      <span className="flex flex-col">
                        <span>{home.tenant.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {t(`roles.tenant.${d.tenant_role}`)}
                        </span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {t("domains.noHome")}
                      </span>
                    ),
                  actions: (
                    <RowActions
                      label={d.domain}
                      actions={[
                        ...(d.verified_at
                          ? [
                              {
                                kind: "form" as const,
                                label: t("domains.setHome"),
                                title: `${t("domains.setHome")}: ${d.domain}`,
                                description: t("domains.homeHint"),
                                action: setDomainHome.bind(null, org, d.domain),
                                submit: t("common.save"),
                                fields: (
                                  <>
                                    <SelectField
                                      id={`tenant-${d.domain}`}
                                      name="tenant_id"
                                      label={t("domains.home")}
                                      defaultValue={d.tenant_id ?? ""}
                                    >
                                      <option value="">
                                        {t("domains.noHome")}
                                      </option>
                                      {o.tenants.map((e) => (
                                        <option
                                          key={e.tenant.id}
                                          value={e.tenant.id}
                                        >
                                          {e.tenant.name}
                                        </option>
                                      ))}
                                    </SelectField>
                                    <SelectField
                                      id={`role-${d.domain}`}
                                      name="role"
                                      label={t("settings.tenantRole")}
                                      defaultValue={d.tenant_role ?? "viewer"}
                                    >
                                      {TENANT_ROLES.map((r) => (
                                        <option key={r} value={r}>
                                          {t(`roles.tenant.${r}`)}
                                        </option>
                                      ))}
                                    </SelectField>
                                  </>
                                ),
                              },
                            ]
                          : [
                              {
                                label: t("domains.verify"),
                                action: verifyDomain.bind(null, org, d.domain),
                              },
                            ]),
                        {
                          label: t("common.delete"),
                          action: removeDomain.bind(null, org, d.domain),
                          confirm: t("domains.removeConfirm"),
                          destructive: true,
                        },
                      ]}
                    />
                  ),
                },
              }
            })}
          />
        </SectionCard>
      ))}
    </div>
  )
}
