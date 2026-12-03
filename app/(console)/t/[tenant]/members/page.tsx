import { UserIcon } from "lucide-react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { NewButton } from "@/components/page/new-button"
import { DataTable } from "@/components/page/data-table"
import { PagedTable } from "@/components/page/paged-table"
import { SelectField } from "@/components/page/fields"
import { ListToolbar } from "@/components/page/list-toolbar"
import { NameCell } from "@/components/page/name-cell"
import { PageHeader } from "@/components/page/page-header"
import { RowActions } from "@/components/page/row-actions"
import { SectionCard } from "@/components/page/section-card"
import { Badge } from "@/components/ui/badge"
import { load } from "@/lib/control"
import { getT } from "@/lib/i18n/server"
import { listUrl, oneOf } from "@/lib/list"
import { matches } from "@/lib/search"
import { TENANT_ROLES } from "@/lib/roles"
import { getMe, getTenant } from "@/lib/session"
import type { Member, OrgRole, TenantRole } from "@/lib/types"

import { removeTenantMember, setTenantRole } from "../../../settings/actions"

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
  searchParams: Promise<{ q?: string; page?: string; access?: string }>
}) {
  const [{ tenant }, query] = await Promise.all([params, searchParams])
  const { q } = query
  const access = oneOf(["org", "direct"] as const, query.access)
  const state = { q, access }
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
    <NameCell
      icon={UserIcon}
      description={m.user.email}
      extra={
        m.user.id === me.user.id && (
          <span className="text-muted-foreground">{`(${t("members.you")})`}</span>
        )
      }
    >
      {m.user.display_name}
    </NameCell>
  )
  const shown = (m: Member<unknown>, via: "org" | "direct") =>
    matches(q, m.user.email, m.user.display_name) && (!access || access === via)
  const byName = (a: Member<unknown>, b: Member<unknown>) =>
    a.user.display_name.localeCompare(b.user.display_name)
  return (
    <>
      <PageHeader title={t("members.title")} description={t("members.hint")}>
        {candidates.length > 0 && (
          <NewButton href={`/t/${tenant}/members/new`}>
            {t("members.add")}
          </NewButton>
        )}
      </PageHeader>
      <PagedTable
        id="members"
        page={query.page}
        params={state}
        toolbar={
          <ListToolbar
            state={state}
            placeholder={t("settings.searchEmail")}
            filters={[
              {
                param: "access",
                options: [
                  { value: "org", label: t("members.viaOrg") },
                  { value: "direct", label: t("members.direct") },
                ],
              },
            ]}
            sorts={[{ label: t("common.name") }]}
          />
        }
        columns={[
          {
            id: "person",
            header: t("members.person"),
            sortHref: listUrl(state)({ sort: undefined }),
            sorted: "asc",
          },
          { id: "role", header: t("common.role") },
          { id: "access", header: t("members.access") },
          { id: "actions", header: "", align: "right", className: "w-0" },
        ]}
        empty={q || access ? t("search.empty") : "–"}
        rows={[
          ...viaOrg
            .filter((m) => shown(m, "org"))
            .sort(byName)
            .map((m) => ({
              id: `org-${m.user.id}`,
              cells: {
                person: person(m),
                role: (
                  <Badge variant="default">{t("roles.tenant.admin")}</Badge>
                ),
                access: (
                  <span className="text-muted-foreground">
                    {`${t("members.viaOrg")} (${t(`roles.org.${m.role}`)})`}
                  </span>
                ),
                actions: null,
              },
            })),
          ...direct
            .filter((m) => shown(m, "direct"))
            .sort(byName)
            .map((m) => ({
              id: m.user.id,
              cells: {
                person: person(m),
                role: (
                  <Badge variant={m.role === "admin" ? "default" : "secondary"}>
                    {t(`roles.tenant.${m.role}`)}
                  </Badge>
                ),
                access: (
                  <span className="text-muted-foreground">
                    {t("members.direct")}
                  </span>
                ),
                actions: editable(m.user.id) ? (
                  <RowActions
                    label={m.user.display_name}
                    actions={[
                      {
                        kind: "form",
                        label: t("members.changeRole"),
                        title: `${t("members.changeRole")}: ${m.user.display_name}`,
                        action: setTenantRole.bind(null, tenant, m.user.id),
                        submit: t("common.save"),
                        fields: (
                          <SelectField
                            name="role"
                            label={t("common.role")}
                            defaultValue={m.role}
                          >
                            {roleOptions}
                          </SelectField>
                        ),
                      },
                      {
                        label: t("members.remove"),
                        action: removeTenantMember.bind(
                          null,
                          tenant,
                          m.user.id
                        ),
                        confirm: t("members.removeConfirm"),
                        destructive: true,
                      },
                    ]}
                  />
                ) : null,
              },
            })),
        ]}
      />
      <SectionCard
        title={t("members.roles")}
        description={t("members.rolesHint")}
        flush
      >
        <DataTable
          bare
          id="member-roles"
          columns={[
            { id: "role", header: t("common.role") },
            { id: "access", header: t("members.access") },
          ]}
          empty="–"
          rows={TENANT_ROLES.map((r) => ({
            id: r,
            cells: {
              role: (
                <span className="font-medium">{t(`roles.tenant.${r}`)}</span>
              ),
              access: (
                <span className="text-muted-foreground">
                  {t(`roles.tenant.${r}.hint`)}
                </span>
              ),
            },
          }))}
        />
      </SectionCard>
    </>
  )
}
