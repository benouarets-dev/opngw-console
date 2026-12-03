import { ShieldIcon, UserCogIcon, UserMinusIcon } from "lucide-react"
import type { Metadata } from "next"

import { ActionForm } from "@/components/page/action-form"
import { CreateDialog } from "@/components/page/create-dialog"
import { PagedTable } from "@/components/page/paged-table"
import {
  OrganizationField,
  SelectField,
  TextField,
} from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { SearchField } from "@/components/page/data-table"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { matches } from "@/lib/search"
import { getMe } from "@/lib/session"
import { ORG_ROLES, TENANT_ROLES } from "@/lib/roles"
import type { Member, OrgRole, TenantRole } from "@/lib/types"

import { invite, removeMember, setOrgRole, setTenantAccess } from "../actions"

export const metadata: Metadata = { title: "Members" }

export default async function MembersSettings({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const [me, t, query] = await Promise.all([getMe(), getT(), searchParams])
  const { q } = query
  const managed = me.organizations.filter(
    (o) => o.role === "owner" || o.role === "admin"
  )
  const [members, tenantMembers] = await Promise.all([
    Promise.all(
      managed.map((o) =>
        load<Member<OrgRole>[]>(`/organizations/${o.organization.id}/members`)
      )
    ),
    Promise.all(
      managed.map((o) =>
        Promise.all(
          o.tenants.map((e) =>
            load<Member<TenantRole>[]>(`/tenants/${e.tenant.id}/members`)
          )
        )
      )
    ),
  ])
  // Only owners may grant or change the owner role.
  const assignable = (role: OrgRole | null) =>
    ORG_ROLES.filter((r) => r !== "owner" || role === "owner")
  const orgOptions = (roles: OrgRole[]) =>
    roles.map((r) => (
      <option key={r} value={r}>
        {t(`roles.org.${r}`)}
      </option>
    ))
  const tenantOptions = TENANT_ROLES.map((r) => (
    <option key={r} value={r}>
      {t(`roles.tenant.${r}`)}
    </option>
  ))
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <PageHeader
        title={t("settings.members")}
        description={t("settings.membersHint")}
      >
        {managed.length > 0 && (
          <CreateDialog
            trigger={t("settings.inviteMembers")}
            title={t("settings.inviteMembers")}
            action={invite}
            submit={t("settings.invite")}
          >
            <TextField
              name="email"
              type="email"
              label={t("common.email")}
              required
            />
            <OrganizationField
              label={t("settings.organization")}
              organizations={managed.map((o) => o.organization)}
            />
            <SelectField
              label={t("common.role")}
              name="org_role"
              defaultValue="member"
            >
              {orgOptions(
                assignable(managed.length === 1 ? managed[0].role : "owner")
              )}
            </SelectField>
            <SelectField
              label={t("nav.tenant")}
              name="tenant_id"
              defaultValue=""
            >
              <option value="">{t("common.none")}</option>
              {managed.map((o) => (
                <optgroup key={o.organization.id} label={o.organization.name}>
                  {o.tenants.map((e) => (
                    <option key={e.tenant.id} value={e.tenant.id}>
                      {e.tenant.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
            <SelectField
              label={t("settings.tenantRole")}
              name="tenant_role"
              defaultValue="viewer"
            >
              {tenantOptions}
            </SelectField>
          </CreateDialog>
        )}
      </PageHeader>
      <SearchField placeholder={t("settings.searchEmail")} value={q} />
      {managed.map((o, i) => {
        const access = (user: string) =>
          o.tenants.map((e, j) => ({
            id: e.tenant.id,
            name: e.tenant.name,
            role:
              tenantMembers[i][j].find((m) => m.user.id === user)?.role ?? null,
          }))
        return (
          <SectionCard
            key={o.organization.id}
            title={o.organization.name}
            flush
          >
            <PagedTable
              bare
              page={query[`page-${o.organization.slug}`]}
              name={`page-${o.organization.slug}`}
              params={query}
              columns={[
                t("common.name"),
                t("common.role"),
                t("settings.tenantAccess"),
                "",
              ]}
              empty="–"
              rows={members[i]
                .filter((m) => matches(q, m.user.email, m.user.display_name))
                .map((m) => {
                  const self = m.user.id === me.user.id
                  const implicit = m.role === "owner" || m.role === "admin"
                  const tenants = access(m.user.id)
                  const granted = tenants.flatMap((e) =>
                    e.role ? [{ ...e, role: e.role }] : []
                  )
                  const changeable =
                    !self && (m.role !== "owner" || o.role === "owner")
                  return [
                    <span key="n" className="flex flex-col">
                      <span className="font-medium">{m.user.display_name}</span>
                      <span className="text-muted-foreground">
                        {m.user.email}
                      </span>
                    </span>,
                    <Badge
                      key="r"
                      variant={m.role === "owner" ? "default" : "secondary"}
                    >
                      {t(`roles.org.${m.role}`)}
                    </Badge>,
                    implicit ? (
                      <span key="a" className="text-muted-foreground">
                        {t("settings.allTenants")}
                      </span>
                    ) : granted.length > 0 ? (
                      <span key="a" className="flex flex-wrap gap-1">
                        {granted.map((e) => (
                          <Badge key={e.id} variant="outline">
                            {`${e.name}: ${t(`roles.tenant.${e.role}`)}`}
                          </Badge>
                        ))}
                      </span>
                    ) : (
                      <span key="a" className="text-muted-foreground">
                        {t("settings.noAccess")}
                      </span>
                    ),
                    changeable ? (
                      <div key="x" className="flex justify-end gap-1">
                        <CreateDialog
                          icon={<UserCogIcon />}
                          iconOnly
                          trigger={t("members.changeRole")}
                          title={`${t("members.changeRole")}: ${m.user.display_name}`}
                          description={t(`roles.org.${m.role}.hint`)}
                          action={setOrgRole.bind(
                            null,
                            o.organization.id,
                            m.user.id
                          )}
                          submit={t("common.save")}
                        >
                          <SelectField
                            name="role"
                            label={t("common.role")}
                            defaultValue={m.role}
                          >
                            {orgOptions(assignable(o.role))}
                          </SelectField>
                        </CreateDialog>
                        {!implicit && tenants.length > 0 && (
                          <CreateDialog
                            icon={<ShieldIcon />}
                            iconOnly
                            trigger={t("settings.editAccess")}
                            title={`${t("settings.editAccess")}: ${m.user.display_name}`}
                            description={t("settings.accessHint")}
                            action={setTenantAccess.bind(
                              null,
                              m.user.id,
                              tenants.map(({ id, role }) => ({ id, role }))
                            )}
                            submit={t("common.save")}
                          >
                            {tenants.map((e) => (
                              <SelectField
                                key={e.id}
                                name={`tenant:${e.id}`}
                                label={e.name}
                                defaultValue={e.role ?? ""}
                              >
                                <option value="">
                                  {t("settings.noAccess")}
                                </option>
                                {tenantOptions}
                              </SelectField>
                            ))}
                          </CreateDialog>
                        )}
                        <ActionForm
                          action={removeMember.bind(
                            null,
                            o.organization.id,
                            m.user.id
                          )}
                          submit={t("members.remove")}
                          icon={<UserMinusIcon />}
                        />
                      </div>
                    ) : null,
                  ]
                })}
            />
          </SectionCard>
        )
      })}
    </div>
  )
}
