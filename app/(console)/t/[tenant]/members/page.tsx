import { UserCogIcon, UserMinusIcon } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { DataTable } from "@/components/page/data-table"
import { PagedTable } from "@/components/page/paged-table"
import { SelectField } from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { TENANT_ROLES } from "@/lib/roles"
import { getMe, getTenant } from "@/lib/session"
import type { Member, OrgRole, TenantRole } from "@/lib/types"

import {
  addTenantMember,
  removeTenantMember,
  setTenantRole,
} from "../../../settings/actions"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("members.title") }
}

/**
 * Members of a tenant and their roles (RBAC): owners and admins of the organization have access
 * through it; everyone else through a tenant role that tenant admins grant, change and remove.
 */
export default async function TenantMembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const [{ tenant }, { page }] = await Promise.all([params, searchParams])
  const [{ entry }, me, t] = await Promise.all([
    getTenant(tenant),
    getMe(),
    getT(),
  ])
  if (entry.role !== "admin") notFound()
  const org = entry.tenant.organization_id
  const [members, orgMembers] = await Promise.all([
    load<Member<TenantRole>[]>(`/tenants/${tenant}/members`),
    load<Member<OrgRole>[]>(`/organizations/${org}/members`),
  ])
  const orgAdmin = (role: OrgRole) => role === "owner" || role === "admin"
  const viaOrg = orgMembers.filter((m) => orgAdmin(m.role))
  const direct = members.filter(
    (m) => !viaOrg.some((o) => o.user.id === m.user.id)
  )
  const candidates = orgMembers.filter(
    (m) => !orgAdmin(m.role) && !members.some((d) => d.user.id === m.user.id)
  )
  // Tenant admins cannot change their own role; organization admins can.
  const myOrgRole = me.organizations.find(
    (o) => o.organization.id === org
  )?.role
  const editable = (user: string) =>
    user !== me.user.id || (myOrgRole != null && orgAdmin(myOrgRole))
  const roleOptions = TENANT_ROLES.map((r) => (
    <option key={r} value={r}>
      {t(`roles.tenant.${r}`)}
    </option>
  ))
  const person = (m: Member<unknown>) => (
    <span key="p" className="flex flex-col">
      <span className="font-medium">
        {m.user.display_name}
        {m.user.id === me.user.id && (
          <span className="font-normal text-muted-foreground">
            {` (${t("members.you")})`}
          </span>
        )}
      </span>
      <span className="text-muted-foreground">{m.user.email}</span>
    </span>
  )
  return (
    <>
      <PageHeader title={t("members.title")} description={t("members.hint")}>
        {candidates.length > 0 && (
          <CreateDialog
            trigger={t("members.add")}
            title={t("members.add")}
            description={t("members.addHint")}
            action={addTenantMember.bind(null, tenant)}
            submit={t("members.add")}
          >
            <SelectField name="user" label={t("members.person")} required>
              {candidates.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {`${m.user.display_name} (${m.user.email})`}
                </option>
              ))}
            </SelectField>
            <SelectField
              name="role"
              label={t("common.role")}
              defaultValue="viewer"
            >
              {roleOptions}
            </SelectField>
          </CreateDialog>
        )}
      </PageHeader>
      <PagedTable
        page={page}
        columns={[
          t("members.person"),
          t("common.role"),
          t("members.access"),
          "",
        ]}
        empty="–"
        rows={[
          ...viaOrg.map((m) => [
            person(m),
            <Badge key="r" variant="default">
              {t("roles.tenant.admin")}
            </Badge>,
            <span key="a" className="text-muted-foreground">
              {`${t("members.viaOrg")} (${t(`roles.org.${m.role}`)})`}
            </span>,
            null,
          ]),
          ...direct.map((m) => [
            person(m),
            <Badge
              key="r"
              variant={m.role === "admin" ? "default" : "secondary"}
            >
              {t(`roles.tenant.${m.role}`)}
            </Badge>,
            <span key="a" className="text-muted-foreground">
              {t("members.direct")}
            </span>,
            editable(m.user.id) ? (
              <div key="x" className="flex justify-end gap-1">
                <CreateDialog
                  icon={<UserCogIcon />}
                  iconOnly
                  trigger={t("members.changeRole")}
                  title={`${t("members.changeRole")}: ${m.user.display_name}`}
                  action={setTenantRole.bind(null, tenant, m.user.id)}
                  submit={t("common.save")}
                >
                  <SelectField
                    name="role"
                    label={t("common.role")}
                    defaultValue={m.role}
                  >
                    {roleOptions}
                  </SelectField>
                </CreateDialog>
                <ActionForm
                  action={removeTenantMember.bind(null, tenant, m.user.id)}
                  submit={t("members.remove")}
                  icon={<UserMinusIcon />}
                />
              </div>
            ) : null,
          ]),
        ]}
      />
      <SectionCard
        title={t("members.roles")}
        description={t("members.rolesHint")}
        flush
      >
        <DataTable
          bare
          columns={[t("common.role"), t("members.access")]}
          empty="–"
          rows={TENANT_ROLES.map((r) => [
            <span key="r" className="font-medium">
              {t(`roles.tenant.${r}`)}
            </span>,
            <span key="h" className="text-muted-foreground">
              {t(`roles.tenant.${r}.hint`)}
            </span>,
          ])}
        />
      </SectionCard>
    </>
  )
}
