import { notFound } from "next/navigation"

import { NewButton } from "@/components/app/new-button"
import { GroupRoles } from "@/components/sso/group-roles"
import { IdpForm } from "@/components/sso/idp-form"
import { PageHeader } from "@/components/opngw/page-header"
import { ScimProvisioning } from "@/components/sso/scim-provisioning"
import { SsoMembers } from "@/components/sso/sso-members"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { deleteIdp, saveIdp } from "@/lib/sso-actions"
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
        title={t("sso.tenantTitle")}
        description={t("sso.tenantHint")}
      >
        {view.idp && (
          <NewButton href={`/t/${tenant}/sso/groups/new`}>
            {t("groups.add")}
          </NewButton>
        )}
        {scim?.base_url && (
          <NewButton href={`/t/${tenant}/sso/scim/new`} variant="outline">
            {t("scim.new")}
          </NewButton>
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
