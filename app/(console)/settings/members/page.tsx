import type { Metadata } from "next"

import { NewButton } from "@/components/page/new-button"
import { PagedTable } from "@/components/page/paged-table"
import { SelectField } from "@/components/page/fields"
import { PageHeader } from "@/components/page/page-header"
import { RowActions } from "@/components/page/row-actions"
import { SearchField } from "@/components/page/data-table"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { matches } from "@/lib/search"
import { getMe } from "@/lib/session"
import { ORG_ROLES, TENANT_ROLES } from "@/lib/roles"
import type { Member, OrgRole, TenantRole } from "@/lib/types"

import { removeMember, setOrgRole, setTenantAccess } from "../actions"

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
          <NewButton href="/settings/members/new">
            {t("settings.inviteMembers")}
          </NewButton>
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
              id="members"
              sort={{
                value: query[`sort-${o.organization.slug}`],
                name: `sort-${o.organization.slug}`,
              }}
              columns={[
                { id: "name", header: t("common.name"), sortable: true },
                { id: "role", header: t("common.role"), sortable: true },
                { id: "access", header: t("settings.tenantAccess") },
                { id: "actions", header: "", align: "right", className: "w-0" },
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
                  return {
                    id: m.user.id,
                    sortValues: {
                      name: m.user.display_name,
                      role: ORG_ROLES.indexOf(m.role),
                    },
                    cells: {
                      name: (
                        <span className="flex flex-col">
                          <span className="font-medium">
                            {m.user.display_name}
                          </span>
                          <span className="text-muted-foreground">
                            {m.user.email}
                          </span>
                        </span>
                      ),
                      role: (
                        <Badge
                          variant={m.role === "owner" ? "default" : "secondary"}
                        >
                          {t(`roles.org.${m.role}`)}
                        </Badge>
                      ),
                      access: implicit ? (
                        <span className="text-muted-foreground">
                          {t("settings.allTenants")}
                        </span>
                      ) : granted.length > 0 ? (
                        <span className="flex flex-wrap gap-1">
                          {granted.map((e) => (
                            <Badge key={e.id} variant="outline">
                              {`${e.name}: ${t(`roles.tenant.${e.role}`)}`}
                            </Badge>
                          ))}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">
                          {t("settings.noAccess")}
                        </span>
                      ),
                      actions: changeable ? (
                        <RowActions
                          label={m.user.display_name}
                          actions={[
                            {
                              kind: "form",
                              label: t("members.changeRole"),
                              title: `${t("members.changeRole")}: ${m.user.display_name}`,
                              description: t(`roles.org.${m.role}.hint`),
                              action: setOrgRole.bind(
                                null,
                                o.organization.id,
                                m.user.id
                              ),
                              submit: t("common.save"),
                              fields: (
                                <SelectField
                                  name="role"
                                  label={t("common.role")}
                                  defaultValue={m.role}
                                >
                                  {orgOptions(assignable(o.role))}
                                </SelectField>
                              ),
                            },
                            ...(!implicit && tenants.length > 0
                              ? [
                                  {
                                    kind: "form" as const,
                                    label: t("settings.editAccess"),
                                    title: `${t("settings.editAccess")}: ${m.user.display_name}`,
                                    description: t("settings.accessHint"),
                                    action: setTenantAccess.bind(
                                      null,
                                      m.user.id,
                                      tenants.map(({ id, role }) => ({
                                        id,
                                        role,
                                      }))
                                    ),
                                    submit: t("common.save"),
                                    fields: tenants.map((e) => (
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
                                    )),
                                  },
                                ]
                              : []),
                            {
                              label: t("members.remove"),
                              action: removeMember.bind(
                                null,
                                o.organization.id,
                                m.user.id
                              ),
                              destructive: true,
                            },
                          ]}
                        />
                      ) : null,
                    },
                  }
                })}
            />
          </SectionCard>
        )
      })}
    </div>
  )
}
