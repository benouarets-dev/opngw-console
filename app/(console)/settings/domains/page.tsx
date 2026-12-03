import { BadgeCheckIcon, Trash2Icon, UserPlusIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable } from "@/components/page/data-table"
import {
  OrganizationField,
  SelectField,
  TextField,
} from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { StatusBadge } from "@/components/page/status-badge"
import { SecretValue } from "@/components/page/secret-value"
import { SectionCard } from "@/components/page/section-card"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { TENANT_ROLES } from "@/lib/roles"
import { getMe } from "@/lib/session"
import type { OrgDomain } from "@/lib/types"

import {
  addDomain,
  removeDomain,
  setDomainHome,
  verifyDomain,
} from "../actions"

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
          <CreateDialog
            trigger={t("domains.add")}
            title={t("domains.add")}
            description={t("domains.addHint")}
            action={addDomain}
            submit={t("domains.add")}
          >
            <OrganizationField
              label={t("settings.organization")}
              organizations={managed.map((o) => o.organization)}
            />
            <TextField
              name="domain"
              label={t("domains.domain")}
              required
              placeholder="example.com"
            />
          </CreateDialog>
        )}
      </PageHeader>
      {managed.map((o, i) => (
        <SectionCard key={o.organization.id} title={o.organization.name} flush>
          <DataTable
            bare
            columns={[
              t("domains.domain"),
              t("domains.status"),
              t("domains.home"),
              "",
            ]}
            empty={t("domains.empty")}
            rows={domains[i].map((d) => {
              const home = o.tenants.find((e) => e.tenant.id === d.tenant_id)
              const org = o.organization.id
              return [
                <code key="d" className="font-medium">
                  {d.domain}
                </code>,
                d.verified_at ? (
                  <StatusBadge key="s" tone="success">
                    {t("domains.verified")}
                  </StatusBadge>
                ) : (
                  <div key="s" className="flex max-w-md flex-col gap-1.5">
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
                home && d.tenant_role ? (
                  <span key="h" className="flex flex-col">
                    <span>{home.tenant.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {t(`roles.tenant.${d.tenant_role}`)}
                    </span>
                  </span>
                ) : (
                  <span key="h" className="text-muted-foreground">
                    {t("domains.noHome")}
                  </span>
                ),
                <div key="x" className="flex justify-end gap-1">
                  {!d.verified_at && (
                    <ActionForm
                      action={verifyDomain.bind(null, org, d.domain)}
                      submit={t("domains.verify")}
                      icon={<BadgeCheckIcon />}
                    />
                  )}
                  {d.verified_at && (
                    <CreateDialog
                      icon={<UserPlusIcon />}
                      iconOnly
                      trigger={t("domains.setHome")}
                      title={`${t("domains.setHome")}: ${d.domain}`}
                      description={t("domains.homeHint")}
                      action={setDomainHome.bind(null, org, d.domain)}
                      submit={t("common.save")}
                    >
                      <SelectField
                        id={`tenant-${d.domain}`}
                        name="tenant_id"
                        label={t("domains.home")}
                        defaultValue={d.tenant_id ?? ""}
                      >
                        <option value="">{t("domains.noHome")}</option>
                        {o.tenants.map((e) => (
                          <option key={e.tenant.id} value={e.tenant.id}>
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
                    </CreateDialog>
                  )}
                  <ActionForm
                    action={removeDomain.bind(null, org, d.domain)}
                    submit={t("common.delete")}
                    confirm={t("domains.removeConfirm")}
                    icon={<Trash2Icon />}
                  />
                </div>,
              ]
            })}
          />
        </SectionCard>
      ))}
    </div>
  )
}
