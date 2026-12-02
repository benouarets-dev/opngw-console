import { ShieldCheckIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { CreateDialog } from "@/components/create-dialog"
import { SelectField, TextField } from "@/components/field"
import { GroupRoles } from "@/components/group-roles"
import { IdpForm } from "@/components/idp-form"
import { PageHeader } from "@/components/page-header"
import { ScimProvisioning } from "@/components/scim-provisioning"
import { SsoMembers } from "@/components/sso-members"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { TENANT_ROLES } from "@/lib/roles"
import {
  addGroupRole,
  createScimToken,
  deleteIdp,
  saveIdp,
} from "@/lib/sso-actions"
import { getTenant } from "@/lib/session"
import type {
  GroupRole,
  IdpView,
  Member,
  ScimView,
  TenantRole,
} from "@/lib/types"

export default async function TenantSsoPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{
    protocol?: string
    accounts?: string
    groups?: string
  }>
}) {
  const { tenant } = await params
  const { protocol, accounts, groups: groupsPage } = await searchParams
  const { entry } = await getTenant(tenant)
  if (entry.role !== "admin") notFound()
  const t = await getT()
  const base = `/tenants/${tenant}`
  const [view, members] = await Promise.all([
    load<IdpView>(`${base}/idp`),
    load<Member<TenantRole>[]>(`${base}/members`),
  ])
  const [groups, scim] = view.idp
    ? await Promise.all([
        load<GroupRole[]>(`${base}/idp/groups`),
        load<ScimView>(`${base}/idp/scim`),
      ])
    : [[], null]
  return (
    <>
      <PageHeader
        icon={ShieldCheckIcon}
        title={t("sso.tenantTitle")}
        description={t("sso.tenantHint")}
      >
        {view.idp && (
          <CreateDialog
            trigger={t("groups.add")}
            title={t("groups.add")}
            action={addGroupRole.bind(null, base)}
            submit={t("groups.add")}
          >
            <TextField
              name="group"
              label={t("groups.group")}
              hint={t("groups.groupHint")}
              required
              maxLength={256}
            />
            <SelectField
              name="role"
              label={t("settings.tenantRole")}
              defaultValue="viewer"
            >
              {TENANT_ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`roles.tenant.${r}`)}
                </option>
              ))}
            </SelectField>
          </CreateDialog>
        )}
        {scim?.base_url && (
          <CreateDialog
            trigger={t("scim.new")}
            title={t("scim.new")}
            description={t("scim.newHint")}
            action={createScimToken.bind(null, base)}
            submit={t("common.create")}
          >
            <TextField
              id="scim-name"
              name="name"
              label={t("common.name")}
              required
              maxLength={100}
              defaultValue={view.idp?.name}
            />
            <SelectField
              name="expires_in_days"
              label={t("tokens.validFor")}
              defaultValue="365"
            >
              {[90, 180, 365].map((d) => (
                <option key={d} value={d}>
                  {t("tokens.days").replace("{days}", String(d))}
                </option>
              ))}
            </SelectField>
          </CreateDialog>
        )}
      </PageHeader>
      <IdpForm
        view={view}
        save={saveIdp.bind(null, base)}
        remove={deleteIdp.bind(null, base)}
        groups
        protocol={protocol}
      />
      {view.idp && <GroupRoles base={base} roles={groups} />}
      {scim && <ScimProvisioning base={base} scim={scim} page={groupsPage} />}
      {view.idp && (
        <SsoMembers
          base={base}
          idp={view.idp}
          users={members.map((m) => m.user)}
          page={accounts}
        />
      )}
    </>
  )
}
